# Architecture

## Provider Pattern (Effect Services + Layers)

Every vendor integration follows the same pattern using Effect-TS:

1. **Service definition** — `Context.Tag` defining the typed interface
2. **Production Layer** — wraps the real vendor SDK (`Layer.scoped` for lifecycle management)
3. **Fallback Layer** — noop/console implementation for local dev (`Layer.succeed` for simple cases)
4. **Factory layer** — reads `AppConfig` and picks the right implementation

### Effect is a boundary pattern, not the app runtime

Effect types the **seams** of this system — the service interfaces, the production/fallback layers,
the env-config dependency, and the worker's job handlers. It is deliberately *not* the execution model
for the apps: **Bun and Next.js own the runtime.** Route handlers, React components, and the Next
build are plain async/await; they reach Effect services through a small `ManagedRuntime` at the edge
(e.g. `apps/web/src/lib/runtime.ts`), not by becoming Effect programs themselves. Keeping Effect at the
boundary is what lets a small product team stay productive while still getting typed services, modeled
errors, and swappable vendors.

Server actions cross that seam through `runAction` / `runValidatedAction` (`apps/web/src/lib/action.ts`),
which run the effect on `AppRuntime` and return a client-safe `ActionResult<T>` — tagged domain errors
become a `code`, defects are captured to Observability and flattened to generic copy. See
`docs/decision-rules.md` §7b and `docs/claude-patterns.md` → *Server action via `runAction`*.

### Example: Analytics

```
packages/analytics/
  src/service.ts    → Analytics (Context.Tag); track is typed against the event catalog
  src/events.ts     → typed event catalog (Valibot schemas) + parseEventProperties
  src/posthog.ts    → PosthogAnalyticsLive (Layer.scoped with Ref + addFinalizer)
  src/noop.ts       → NoopAnalyticsLive (Layer.succeed)
  src/index.ts      → AnalyticsLive (Layer.unwrapEffect + AppConfig)
```

### Layer Types — When to Use Which

| Layer constructor | When to use | Example |
|---|---|---|
| `Layer.succeed` | Pure synchronous, no init/cleanup | `NoopAnalyticsLive`, `ConsoleEmailLive` |
| `Layer.effect` | Needs Effect primitives (Ref, etc.) but no cleanup | `InlineJobsLive` |
| `Layer.scoped` | Needs initialization AND cleanup (finalizers) | `PosthogAnalyticsLive`, `PostHogObservabilityLive` |
| `Layer.sync` | Synchronous construction from a function | `AppConfigLive` |

### Error Handling

Each service defines typed errors using `Data.TaggedError`:

```typescript
class EmailError extends Data.TaggedError("EmailError")<{ message: string }> {}
```

These flow through Effect's typed error channel. Use `Effect.tryPromise` for fallible async work and `Effect.try` for fallible sync work — both map errors to the service's typed error.

### Defining effects — `Effect.fn` vs arrow wrappers

Prefer `Effect.fn` for **standalone, reusable utility effects**. It names the effect (so it shows up in traces/spans) and keeps the generator body first-class:

```typescript
export const fetchUser = Effect.fn("fetchUser")(function* (id: string) {
  const raw = yield* Effect.tryPromise({
    try: () => api.getUser(id),
    catch: (e) => new UserError({ message: e instanceof Error ? e.message : "Failed" }),
  });
  return yield* decodeUser(raw);
});
```

Use an arrow wrapper `(params) => Effect.gen(function* () { ... })` **only** when the effect must capture external lexical scope or wrap a dynamic callback. The service-method closures defined inside a layer are the canonical exception — they close over the vendor `client`/`config` created during layer construction, so the arrow wrapper is correct there (and is why the provider examples above are written that way).

### AppConfig Dependency Injection

All service factory layers depend on `AppConfig` rather than reading `process.env` directly. This makes them testable and composable:

```typescript
// packages/analytics/src/index.ts
export const AnalyticsLive: Layer.Layer<Analytics, never, AppConfig> = Layer.unwrapEffect(
  Effect.gen(function* () {
    const config = yield* AppConfig;
    const key = config.env.NEXT_PUBLIC_POSTHOG_KEY || config.env.POSTHOG_KEY;

    if (key) {
      return PosthogAnalyticsLive(key, config.env.POSTHOG_HOST);
    }
    return NoopAnalyticsLive;
  }),
);
```

The `AppConfig` dependency is satisfied at the runtime level:

```typescript
// apps/web/src/lib/runtime.ts
const ServicesLayer = Layer.mergeAll(
  AnalyticsLive,
  FeatureFlagsLive,
  ObservabilityLive,
  EmailLive,
  StorageLive,
  JobsLive,
);

// AppConfigLive provides the config to all services
export const AppLayer = ServicesLayer.pipe(Layer.provide(AppConfigLive));
export const AppRuntime = ManagedRuntime.make(AppLayer);
```

### Reference Implementations

- **Gold standard** (Layer.scoped + lifecycle): `packages/observability/src/posthog.ts`
- **Good Ref usage** (Layer.effect + mutable state): `packages/jobs/src/inline.ts`
- **Good factory** (Layer.unwrapEffect + AppConfig): `packages/analytics/src/index.ts`

### Graceful Degradation

The client-side PostHog layers (analytics, flags) use `Effect.tryPromise` + `Effect.orElseSucceed` so that if `posthog-js` fails to load (CDN down, import error), the service silently degrades to returning defaults instead of crashing the fiber:

```typescript
const ph = yield* Effect.tryPromise({
  try: () => import("posthog-js").then(m => m.default),
  catch: () => null as never,
}).pipe(Effect.orElseSucceed(() => null));
```

## Package Responsibilities

| Package | Responsibility | Dependencies |
|---|---|---|
| `@repo/config` | Env validation (Valibot), AppConfig service (Effect) | valibot, effect |
| `@repo/types` | Shared TypeScript types | none |
| `@repo/db` | Prisma client, schema, migrations, seed | @prisma/client |
| `@repo/auth` | Better Auth server + client | better-auth, @repo/db |
| `@repo/ui` | shadcn/ui components | react, radix-ui, tailwind |
| `@repo/analytics` | Analytics tracking | posthog-js, posthog-node, effect, @repo/config |
| `@repo/flags` | Feature flag evaluation | posthog-js, effect, @repo/config |
| `@repo/observability` | Error tracking + Effect-native structured logging | posthog-node, effect, @repo/config |
| `@repo/email` | Email sending + React Email templates | resend, nodemailer, @react-email/components, effect, @repo/config |
| `@repo/storage` | File upload/download | @aws-sdk/client-s3, effect, @repo/config |
| `@repo/jobs` | Background job queue | bullmq, ioredis, valibot, effect, @repo/config |

## Dependency Rules

1. **Apps import packages** — never the reverse
2. **Packages never import vendor SDKs in apps** — SDKs live inside packages only
3. **All integration packages depend on `@repo/config`** via `AppConfig` Effect service
4. **`@repo/auth` depends on `@repo/db`** for the Prisma adapter
5. **`@repo/ui` is independent** — no backend dependencies
6. **All factory layers use `Layer.unwrapEffect` + `AppConfig`** — never read `process.env` directly
