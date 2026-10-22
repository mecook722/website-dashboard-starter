# Core Mode vs Integrated Mode

## Overview

The repo operates in two modes based on which environment variables are configured.

## Core Mode

**Minimum viable setup.** The app runs with only:

- PostgreSQL (local or Docker)
- 3 environment variables

```
DATABASE_URL=postgresql://user:pass@localhost:5432/starter
BETTER_AUTH_SECRET=<random-32-char-string>
BETTER_AUTH_URL=http://localhost:3000
```

### What works in Core Mode

| Feature | Status | How |
|---|---|---|
| Next.js app | Full | Direct |
| Authentication | Full | Better Auth + Prisma |
| Database | Full | Prisma + PostgreSQL |
| UI components | Full | shadcn/ui |
| Analytics | Fallback | `NoopAnalyticsLive` — logs to console |
| Feature flags | Fallback | `StaticFeatureFlagsLive` — returns defaults |
| Error tracking | Fallback | `ConsoleObservabilityLive` — logs to console |
| Email | Fallback | `ConsoleEmailLive` — logs to console |
| Storage | Fallback | `LocalStorageLive` — saves to `./uploads/` |
| Jobs | Fallback | `InlineJobsLive` — executes synchronously |

### When to use Core Mode

- Local development (default)
- Quick prototyping
- When you don't have vendor accounts yet
- CI environments (tests run in Core mode)

## Integrated Mode

**Full stack.** Enable services by adding their environment variables.

### Enabling Services

Each service activates when its env vars are present:

| Service | Env Var(s) | Production Layer |
|---|---|---|
| Analytics | `POSTHOG_KEY` | `PosthogAnalyticsLive` |
| Feature Flags | `POSTHOG_KEY` | `PosthogFeatureFlagsLive` |
| Observability | `POSTHOG_KEY` (+ `NEXT_PUBLIC_SENTRY_DSN` for Sentry capture) | `PostHogObservabilityLive` |
| Email | `SMTP_URL` / `RESEND_API_KEY` | `SmtpEmailLive` / `ResendEmailLive` |
| Storage | `R2_ACCOUNT_ID` + keys / `S3_ENDPOINT` + keys | `R2StorageLive` / `S3StorageLive` (MinIO) |
| Jobs | `REDIS_URL` / `CLOUDFLARE_QUEUE_URL` + token | `BullMQRedisJobsLive` / `CloudflareQueueJobsLive` ([recipe](recipes/cloudflare-queues.md)) |

### Local Integrated Mode

Use the kickoff script flags to run local alternatives:

```bash
bun run kickoff --all              # All local services
bun run kickoff --cloudflare       # Local R2 + Queues via Wrangler
bun run kickoff --minio            # Local S3-compatible storage via MinIO
bun run kickoff --jobs             # Local Redis for the BullMQ jobs queue
bun run kickoff --email            # Local email via Mailpit
```

Observability has no kickoff flag: it falls back to console locally, and lights up
when `POSTHOG_KEY` is set (PostHog) and/or `NEXT_PUBLIC_SENTRY_DSN` is set (Sentry
SDK exception capture, with exceptions also forwarded into PostHog).

### Production Integrated Mode

Set the real vendor env vars in Railway (or your deployment platform). Each service lights up independently — you can enable them one at a time.

## How It Works

Each package exports a factory layer that reads `AppConfig` and picks the right implementation:

```typescript
export const AnalyticsLive: Layer.Layer<Analytics, never, AppConfig> = Layer.unwrapEffect(
  Effect.gen(function* () {
    const config = yield* AppConfig;
    if (config.env.POSTHOG_KEY) {
      return PosthogAnalyticsLive(config.env.POSTHOG_KEY);
    }
    return NoopAnalyticsLive;  // Core mode fallback
  }),
);
```

All layers are merged in `apps/web/src/lib/runtime.ts`, with `AppConfigLive` at the base:

```typescript
const ServicesLayer = Layer.mergeAll(
  AnalyticsLive,
  FeatureFlagsLive,
  ObservabilityLive,
  EmailLive,
  StorageLive,
  JobsLive,
);
export const AppLayer = ServicesLayer.pipe(Layer.provide(AppConfigLive));
```

## Dev Status Page

Visit `http://localhost:3000/dev` to see which services are active vs using fallbacks.

## Philosophy

**The app works without the ecosystem. The ecosystem enhances the app, not holds it hostage.**

A vendor outage, missing API key, or unfinished integration should never prevent the app from starting or developers from working.
