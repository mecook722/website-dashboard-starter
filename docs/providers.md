# Provider Pattern

## How It Works

Every vendor integration is an Effect **Service** (interface) with one or more **Layers** (implementations). All factory layers depend on `AppConfig` for configuration, making them testable without monkey-patching `process.env`.

### Adding a New Provider Implementation

1. Define the service in `src/service.ts` (if new):
```typescript
class MyService extends Context.Tag("MyService")<MyService, {
  readonly doThing: (input: string) => Effect.Effect<Result, MyError>
}>() {}

class MyError extends Data.TaggedError("MyError")<{ message: string }> {}
```

2. Create a production Layer in `src/<vendor>.ts`:
```typescript
// Use Layer.scoped if you need initialization + cleanup
export const VendorMyServiceLive = (apiKey: string) =>
  Layer.scoped(MyService, Effect.gen(function* () {
    // Initialize client
    const client = yield* Effect.tryPromise({ ... });
    // Register cleanup
    yield* Effect.addFinalizer(() => Effect.sync(() => client.close()));

    return {
      doThing: (input) => Effect.tryPromise({
        try: () => client.doThing(input),
        catch: (e) => new MyError({ message: e instanceof Error ? e.message : "Failed" }),
      }),
    };
  }));
```

3. Create a fallback Layer in `src/noop.ts`:
```typescript
export const NoopMyServiceLive = Layer.succeed(MyService, {
  doThing: (input) => Effect.succeed({ result: "noop" }),
});
```

4. Create the factory layer in `src/index.ts` that reads `AppConfig`:
```typescript
import { AppConfig } from "@repo/config";

export const MyServiceLive: Layer.Layer<MyService, never, AppConfig> = Layer.unwrapEffect(
  Effect.gen(function* () {
    const config = yield* AppConfig;
    const key = config.env.VENDOR_KEY;
    if (key) return VendorMyServiceLive(key);
    return NoopMyServiceLive;
  }),
);
```

5. Add the layer to the app runtime in `apps/web/src/lib/runtime.ts`:
```typescript
const ServicesLayer = Layer.mergeAll(
  // ...existing layers
  MyServiceLive,
);
// AppConfigLive is already provided at the bottom
```

6. Declare any new env vars with `bun run secrets:declare <NAME> --scope <shared|web|...>` — don't hand-edit `env.ts`/`.env.example`/`.env.template`; they're generated from the manifest.

### Swapping a Vendor

To replace PostHog with another analytics vendor:

1. Create `packages/analytics/src/new-vendor.ts` with a new Layer
2. Update `AnalyticsLive` in `packages/analytics/src/index.ts` to check the new env var
3. No app code changes needed — the `Analytics` service interface stays the same

### Testing with Mock Layers

```typescript
const TestLayer = Layer.succeed(Analytics, {
  identify: () => Effect.void,
  track: vi.fn(() => Effect.void),
  page: () => Effect.void,
  reset: () => Effect.void,
});

const result = await Effect.runPromise(
  myProgram.pipe(Effect.provide(TestLayer))
);
```

To test with `AppConfigTest`:
```typescript
import { AppConfigTest } from "@repo/config";

// Override specific env vars for testing
const TestConfig = AppConfigTest({ POSTHOG_KEY: "test-key" });
const result = await Effect.runPromise(
  myProgram.pipe(Effect.provide(Layer.merge(TestConfig, AnalyticsLive)))
);
```

## All Providers

| Service | Package | Factory Layer | Production | Fallback |
|---|---|---|---|---|
| `Analytics` | `@repo/analytics` | `AnalyticsLive` | `PosthogAnalyticsLive` | `NoopAnalyticsLive` |
| `FeatureFlags` | `@repo/flags` | `FeatureFlagsLive` | `PosthogFeatureFlagsLive` | `StaticFeatureFlagsLive` |
| `Observability` | `@repo/observability` | `ObservabilityLive` | `PostHogObservabilityLive` | `ConsoleObservabilityLive` |
| `Email` | `@repo/email` | `EmailLive` | `ResendEmailLive` / `SmtpEmailLive` | `ConsoleEmailLive` |
| `Storage` | `@repo/storage` | `StorageLive` | `R2StorageLive` / `S3StorageLive` | `LocalStorageLive` |
| `Jobs` | `@repo/jobs` | `JobsLive` | `BullMQRedisJobsLive` / `CloudflareQueueJobsLive` | `InlineJobsLive` |
| `AppConfig` | `@repo/config` | — | `AppConfigLive` | `AppConfigTest` |

### Observability: Effect service + Sentry SDK

The `Observability` Effect service above is the **typed, manual** capture interface
(`captureException` / `captureMessage`), PostHog-backed in production and console in
Core mode. **Automatic, unhandled** exception capture is wired separately through the
Sentry SDK in `apps/web` (`instrumentation.ts`, `instrumentation-client.ts`,
`sentry.server.config.ts`, `sentry.edge.config.ts`). Those files live in `apps/web/src/`
(where Next.js looks for instrumentation when the app uses a `src/` directory); they gate on `NEXT_PUBLIC_SENTRY_DSN` via
`sentryDsn()` from `@repo/observability/sentry`, so Core mode never starts Sentry.
Browser exceptions are also forwarded into PostHog via
`posthog.sentryIntegration({ sendExceptionsToPostHog: true })`, respecting PostHog's
own consent/opt-out.
