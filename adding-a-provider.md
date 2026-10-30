# How to Add a New Provider Implementation

This guide covers two scenarios:
1. **Adding a new implementation** for an existing service (e.g., swapping PostHog for Amplitude)
2. **Creating an entirely new service** (e.g., adding a payment provider)

## Adding a New Implementation to an Existing Service

Example: adding an Amplitude analytics implementation alongside PostHog.

### 1. Create the implementation file

`packages/analytics/src/amplitude.ts`:

```typescript
import { Effect, Layer } from "effect";
import { Analytics } from "./service";

export const AmplitudeAnalyticsLive = (apiKey: string) =>
  Layer.succeed(Analytics, {
    identify: (userId, traits) =>
      Effect.sync(() => {
        // Amplitude SDK calls here
      }),
    track: (event, properties) =>
      Effect.sync(() => {
        // Amplitude SDK calls here
      }),
    page: (name, properties) =>
      Effect.sync(() => {
        // Amplitude SDK calls here
      }),
    reset: () =>
      Effect.sync(() => {
        // Amplitude SDK calls here
      }),
  });
```

### 2. Export from index.ts

```typescript
export { AmplitudeAnalyticsLive } from "./amplitude";
```

### 3. Update the factory

In `packages/analytics/src/index.ts`:

```typescript
// Read config via AppConfig — never process.env in package code.
export const AnalyticsLive: Layer.Layer<Analytics, never, AppConfig> = Layer.unwrapEffect(
  Effect.gen(function* () {
    const config = yield* AppConfig;
    if (config.env.POSTHOG_KEY) return PosthogAnalyticsLive(config.env.POSTHOG_KEY);
    if (config.env.AMPLITUDE_KEY) return AmplitudeAnalyticsLive(config.env.AMPLITUDE_KEY);
    return NoopAnalyticsLive;
  }),
);
```

### 4. Add env vars

Declare the new var (don't hand-edit the generated env files):

```bash
bun run secrets:declare AMPLITUDE_KEY --scope shared
```

### 5. No app changes needed

The `Analytics` service interface stays the same. Apps don't know or care which implementation is active.

---

## Creating an Entirely New Service

Example: adding a `Payments` service.

### 1. Create the package

```bash
mkdir -p packages/payments/src
```

### 2. Create package.json

```json
{
  "name": "@repo/payments",
  "version": "0.0.0",
  "private": true,
  "type": "module",
  "scripts": {
    "test": "vitest run",
    "type-check": "tsc --noEmit"
  },
  "exports": {
    ".": "./src/index.ts",
    "./service": "./src/service.ts"
  },
  "dependencies": {
    "effect": "^3.14.0",
    "@repo/config": "workspace:*"
  }
}
```

### 3. Define the service

`packages/payments/src/service.ts`:

```typescript
import { Context, Data, Effect } from "effect";

export class PaymentError extends Data.TaggedError("PaymentError")<{
  message: string;
}> {}

export class Payments extends Context.Tag("Payments")<
  Payments,
  {
    readonly createCheckout: (
      amount: number,
      currency: string,
    ) => Effect.Effect<{ url: string }, PaymentError>;
    readonly getPayment: (
      id: string,
    ) => Effect.Effect<{ status: string }, PaymentError>;
  }
>() {}
```

### 4. Create production implementation

`packages/payments/src/stripe.ts`

### 5. Create fallback implementation

`packages/payments/src/mock.ts`

### 6. Create factory layer with AppConfig dependency

`packages/payments/src/index.ts`:

```typescript
import { Effect, Layer } from "effect";
import { AppConfig } from "@repo/config";
import { Payments } from "./service";
import { MockPaymentsLive } from "./mock";
import { StripePaymentsLive } from "./stripe";

export { Payments, PaymentError } from "./service";
export { MockPaymentsLive } from "./mock";
export { StripePaymentsLive } from "./stripe";

export const PaymentsLive: Layer.Layer<Payments, never, AppConfig> = Layer.unwrapEffect(
  Effect.gen(function* () {
    const config = yield* AppConfig;
    const key = config.env.STRIPE_SECRET_KEY;
    if (key) return StripePaymentsLive(key);
    return MockPaymentsLive;
  }),
);
```

**Important**: Use `Layer.unwrapEffect` + `AppConfig` instead of reading `process.env` directly. This makes the factory testable with `AppConfigTest`.

### 7. Wire into the app runtime

In `apps/web/src/lib/runtime.ts`:

```typescript
import { PaymentsLive } from "@repo/payments";

const ServicesLayer = Layer.mergeAll(
  // ...existing layers
  PaymentsLive,
);
// AppConfigLive is already provided at the bottom
```

### 8. Add env vars, tests, docs

- Declare `STRIPE_SECRET_KEY` with `bun run secrets:declare STRIPE_SECRET_KEY --scope web --sensitive` (regenerates `env.ts`/`.env.example`/`.env.template` — don't hand-edit them)
- Write tests for the mock implementation
- Update `apps/web/src/app/dev/page.tsx` to show the new service
- Update `docs/providers.md` table

### Checklist

- [ ] Service defined with `Context.Tag`
- [ ] Errors defined with `Data.TaggedError`
- [ ] Production Layer implementation
- [ ] Fallback/mock Layer implementation
- [ ] Factory function with env-based selection
- [ ] Env vars added to config package
- [ ] Wired into app runtime
- [ ] Tests for fallback layer
- [ ] Added to dev status page
