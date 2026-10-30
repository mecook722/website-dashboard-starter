# Claude Code Patterns

Quick reference for the patterns Claude Code should follow when working in this repo. Not architecture docs — these are the practical "how to do X" recipes.

## Adding an Effect service method

When a service needs a new method:

```typescript
// 1. Add to the service tag (packages/X/src/service.ts)
export class MyService extends Context.Tag("MyService")<MyService, {
  readonly existingMethod: () => Effect.Effect<void>;
  readonly newMethod: (input: string) => Effect.Effect<Result, MyError>;  // add here
}>() {}

// 2. Implement in EVERY Layer (production + fallback)
// Production (packages/X/src/vendor.ts):
newMethod: (input) => Effect.tryPromise({
  try: () => vendorSdk.doThing(input),
  catch: (e) => new MyError({ message: e instanceof Error ? e.message : "Failed" }),
}),

// Fallback (packages/X/src/noop.ts):
newMethod: (input) => Effect.succeed({ result: "noop" }),
```

## Defining standalone effects: prefer `Effect.fn`

For a **standalone, reusable utility effect** (a helper not tied to a specific layer instance), use `Effect.fn` — it names the effect for tracing and keeps the generator first-class:

```typescript
// DO — standalone reusable effect
export const fetchUser = Effect.fn("fetchUser")(function* (id: string) {
  const raw = yield* Effect.tryPromise({
    try: () => api.getUser(id),
    catch: (e) => new UserError({ message: e instanceof Error ? e.message : "Failed" }),
  });
  return yield* decodeUser(raw);
});

// DON'T — arrow + Effect.gen for a standalone helper that captures nothing
export const fetchUser = (id: string) => Effect.gen(function* () { /* ... */ });
```

Use an arrow wrapper `(params) => Effect.gen(...)` **only** when the effect closes over external lexical scope (a layer's `client`/`config`) or wraps a dynamic callback — which is exactly why the service-method closures in "Adding an Effect service method" above are arrow-wrapped.

## Adding an analytics event

Server-side / service-layer events go through a typed catalog, the same way jobs go through the
job registry. You **cannot** `track` an event that isn't declared — the name and payload are typed
against the catalog and re-validated at runtime before reaching PostHog.

```typescript
// 1. Declare the event in packages/analytics/src/events.ts (add to `eventSchemas`).
//    Name is `object_verb` snake_case; property keys are snake_case; flat primitives.
export const eventSchemas = {
  // ...existing events
  invoice_paid: v.object({
    plan_tier: v.picklist(["free", "pro", "enterprise"]),
    amount_cents: v.pipe(v.number(), v.integer()),
  }),
} as const;

// 2. Emit it — name + payload are checked at compile time, validated at runtime.
const program = Effect.gen(function* () {
  const analytics = yield* Analytics;
  yield* analytics.track("invoice_paid", { plan_tier: "pro", amount_cents: 4900 });
});
```

Rules: no PII beyond what the schema lists, prefer flat primitives over nested objects/arrays, and
add the schema **first** — that's the forcing function. This governs server-side events only; the
client-side PostHog provider in `apps/web/src/components/analytics/` (autocapture, pageviews) is
separate. See the header comment in `events.ts` for the full convention, and
`docs/decision-rules.md` §7a for the client-vs-server-vs-don't-track fork.

## Server action via `runAction`

Every server action runs its effect through `runAction` / `runValidatedAction`
(`apps/web/src/lib/action.ts`) — never `AppRuntime.runPromise` directly. The boundary returns a
JSON-safe `ActionResult<T>` and encodes the error policy for you: tagged domain errors pass through
as a `code` (not captured); defects are captured to Observability with `{ action: name }` context
and flattened to a generic `InternalError`; a Valibot miss short-circuits to `ValidationError`
before the effect runs. Canonical worked example: `apps/web/src/app/feedback/feedback.ts` (effect
core: tagged error, schema, `buildFeedbackEffect`) + `apps/web/src/app/feedback/actions.ts` (the
`"use server"` boundary).

```typescript
// actions.ts — "use server". Next.js requires these modules to export ONLY async
// functions, so the tagged error, schema, and effect builder live in ./feedback.ts.
// Tagged FeedbackError is a domain result (returned), not an incident (captured).
export async function submitFeedback(rawInput: unknown) {
  return runValidatedAction("submitFeedback", feedbackInputSchema, rawInput, (input) =>
    buildFeedbackEffect(liveDeps, input, userId), // Effect<T, FeedbackError, Analytics | Jobs>
  );
}
```

```tsx
// Client component: switch on the discriminated ActionResult. Never throws to the client,
// never leaks internals — `result.error.code` is a _tag or "ValidationError"/"InternalError".
const result = await submitFeedback({ message, rating });
if (result.ok) {
  // result.data
} else {
  setError(result.error.code === "ValidationError" ? copy.validation : copy.generic);
}
```

The built effect may require any service `AppRuntime` provides (Analytics, Jobs, Email, ...) — never
build a per-request layer for a service the runtime already has. Which errors are results vs captured
incidents: `docs/decision-rules.md` §7b.

## Which Layer constructor to use

```
Is there async initialization or cleanup?
  YES → Layer.scoped + Effect.addFinalizer
        (PosthogAnalyticsLive, PostHogObservabilityLive)

Does it need mutable state (Ref, Map)?
  YES → Layer.effect + Ref.make
        (InlineJobsLive)

Is everything pure and synchronous?
  YES → Layer.succeed
        (NoopAnalyticsLive, ConsoleEmailLive, StaticFeatureFlagsLive)

Does it construct from a synchronous function?
  YES → Layer.sync
        (AppConfigLive)
```

## Effect error mapping

Always map errors to the service's typed error. Never let raw exceptions escape.

```typescript
// Async vendor call — use Effect.tryPromise
Effect.tryPromise({
  try: () => vendor.send(data),
  catch: (e) => new MyError({
    message: e instanceof Error ? e.message : "Operation failed",
  }),
})

// Sync operation — use Effect.try
Effect.try({
  try: () => fs.readFileSync(path),
  catch: (e) => new MyError({
    message: e instanceof Error ? e.message : "Read failed",
  }),
})

// Graceful degradation (PostHog pattern) — catch and return default
Effect.tryPromise({
  try: () => import("posthog-js").then(m => m.default),
  catch: () => null as never,
}).pipe(Effect.orElseSucceed(() => null))
```

## Factory layer with AppConfig

Every integration package exports a `*Live` layer that depends on `AppConfig`:

```typescript
import { Effect, Layer } from "effect";
import { AppConfig } from "@repo/config";

export const MyServiceLive: Layer.Layer<MyService, never, AppConfig> = Layer.unwrapEffect(
  Effect.gen(function* () {
    const config = yield* AppConfig;
    if (config.env.MY_KEY) {
      return ProductionLayer(config.env.MY_KEY);
    }
    return FallbackLayer;
  }),
);
```

**Never** read `process.env` in package code. Always go through `AppConfig`.

## Adding a new env var

Run one command — do **not** hand-edit the generated files:

```bash
bun run secrets:declare MY_KEY --scope shared [--sensitive] [--required] [--description "..."]
```

It adds the var to `packages/config/src/env.ts` (Valibot schema + `secretMeta`), regenerates
`.env.example`, `.env.template`, and `apps/web/src/app/dev/manifest.data.ts`, and creates a
placeholder in your active secret manager. The pre-commit hook runs `secrets:audit` and blocks any
commit referencing an undeclared `process.env.X`.

**Never hand-edit** `env.ts`, `.env.example`, `.env.template`, or `manifest.data.ts` — they are
regenerated from the manifest, and `check:ci` fails (`secrets generate --check`) if they drift. To
change an existing var's scope or sensitivity, edit its `secretMeta({...})` in `env.ts` and run
`bun run secrets:generate`. See `docs/secrets.md`.

## File naming conventions

```
packages/X/
  src/
    service.ts          → Context.Tag + Data.TaggedError
    vendor-name.ts      → Production Layer (e.g., posthog.ts, resend.ts)
    noop.ts / console.ts / local.ts / inline.ts / static.ts → Fallback Layer
    index.ts            → Factory layer (*Live) + barrel exports
    __tests__/
      feature.test.ts   → Tests for that feature
  vitest.config.ts      → { test: { globals: true } }
  tsconfig.json         → extends root, adds outDir/rootDir
  package.json          → exports map, scripts (test, type-check)
```

## Test patterns

```typescript
// Test with a real Layer
const program = Effect.gen(function* () {
  const svc = yield* MyService;
  return yield* svc.doThing("input");
});
const result = await Effect.runPromise(program.pipe(Effect.provide(FallbackLayer)));
expect(result).toBe(expected);

// Test failure mode
const result = await Effect.runPromiseExit(program.pipe(Effect.provide(FailingLayer)));
expect(result._tag).toBe("Failure");

// Test with AppConfigTest
import { AppConfigTest } from "@repo/config";
const TestConfig = AppConfigTest({ MY_KEY: "test-value" });
const layer = Layer.merge(TestConfig, MyServiceLive);
```

## Import rules

```typescript
// Apps import from packages — ALWAYS use the package name
import { Analytics } from "@repo/analytics";
import { Button } from "@repo/ui/components/button";
import { getSession } from "@/lib/auth-server";  // local app import

// Packages import from other packages
import { AppConfig } from "@repo/config";

// NEVER in apps:
import posthog from "posthog-js";     // vendor SDK — belongs in packages/
import { Resend } from "resend";       // vendor SDK — belongs in packages/
```

## Common operations

### Run tests for one package
```bash
bun run --filter @repo/analytics test
```

### Type-check everything
```bash
bun run type-check
```

### Lint and format
```bash
bun run check        # fix issues
bun run check:ci     # check only (CI)
```

### Add a shadcn component
```bash
cd packages/ui
bunx shadcn@latest add dialog
# Then export from packages/ui/src/index.ts
```

### Run the dev status page
```
http://localhost:3000/dev
```

## Anti-patterns to avoid

```typescript
// DON'T: read process.env in packages
const key = process.env.MY_KEY;  // breaks testability

// DO: use AppConfig
const config = yield* AppConfig;
const key = config.env.MY_KEY;

// DON'T: use Effect.promise for fallible work
Effect.promise(async () => await fetch(url))  // hides errors as defects

// DO: use Effect.tryPromise with error mapping
Effect.tryPromise({
  try: () => fetch(url),
  catch: (e) => new MyError({ message: "Fetch failed" }),
})

// DON'T: arrow + Effect.gen for a standalone effect that captures nothing
export const parse = (raw: unknown) => Effect.gen(function* () { ... });  // loses the trace name

// DO: Effect.fn for standalone reusable effects (arrow wrappers only when capturing scope)
export const parse = Effect.fn("parse")(function* (raw: unknown) { ... });

// DON'T: module-level mutable state
let counter = 0;  // leaks across requests

// DO: use Effect.Ref inside a Layer
const ref = yield* Ref.make(0);

// DON'T: Layer.succeed for async init
Layer.succeed(MyService, { init: () => ... })  // deferred, not lifecycle-managed

// DO: Layer.scoped for async init + cleanup
Layer.scoped(MyService, Effect.gen(function* () {
  const client = yield* Effect.tryPromise({ ... });
  yield* Effect.addFinalizer(() => ...);
  return { ... };
}))
```

## Modeling an error (tagged; shared vs inline)

Errors are `Data.TaggedError` values carrying a client-safe `message` — the `{ _tag, message }` shape `runAction` maps to an `ActionResult`. **Shared** errors (a second consumer catches them by tag) go in `@repo/errors`; **single-use** errors stay inline at their point of use. `_tag`s must be unique.

```typescript
// Shared — packages/errors/src/index.ts
export class NotFoundError extends Data.TaggedError("NotFoundError")<{
  readonly message: string;
  readonly entity?: string;
}> {}

// Single-use — inline in the feature (e.g. apps/web/src/app/feedback/feedback.ts)
class FeedbackError extends Data.TaggedError("FeedbackError")<{ readonly message: string }> {}
```

A `DbError` is an infrastructure fault, not a domain outcome — turn it into a defect at the boundary so observability captures it instead of surfacing to the client:

```typescript
effect.pipe(Effect.catchTag("DbError", Effect.die));
```

## Accessing the database (`tryDbOperation`)

Never call Prisma bare. Wrap it for timeout + retry-on-transient + typed `DbError`; map expected conditions to domain errors yourself.

```typescript
import { tryDbOperation } from "@repo/db/resilience";
import type { User } from "@repo/db/types"; // curated surface — never "@prisma/client"

const findUser = (id: string): Effect.Effect<User, DbError | NotFoundError> =>
  tryDbOperation(() => prisma.user.findUnique({ where: { id } })).pipe(
    Effect.flatMap((u) =>
      u ? Effect.succeed(u) : Effect.fail(new NotFoundError({ message: "User not found", entity: "User" })),
    ),
  );
```

## Defining a schema (inference + branded IDs)

Shared primitives live in `@repo/schema`; feature-specific schemas stay next to the feature. Always infer the type from the schema — never hand-write it. Use branded IDs so entity ids aren't interchangeable.

```typescript
import * as v from "valibot";
import { idSchema, paginationRequestSchema } from "@repo/schema";

export const userIdSchema = idSchema("User");
export type UserId = v.InferOutput<typeof userIdSchema>; // branded: not assignable to a ProjectId

export const listUsersSchema = v.object({ ...paginationRequestSchema.entries });
export type ListUsers = v.InferOutput<typeof listUsersSchema>;
```
