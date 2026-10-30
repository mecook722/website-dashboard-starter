# Golden Repo Standard

> **Archived template-development record.** This is the original aspirational standard that kicked off
> the build — kept for provenance, not as current truth, and not needed to build a product *on* the
> template. The shipped repo diverged from it in a few places: most visibly **observability ships as
> PostHog + the Sentry SDK, not GlitchTip** (no GlitchTip is in the codebase), and **jobs ship as
> BullMQ/Redis with Cloudflare Queues demoted to a recipe**. See
> [`hardening-narrative.md`](hardening-narrative.md) for what actually shipped and why.

## Purpose

This document defines the default engineering standard for future projects.

The goal is to create a production-ready monorepo foundation for Next.js-based products that is easy to run locally, easy to scale, and safe to reuse across multiple projects. The standard should prioritize clarity, maintainability, graceful degradation of integrations, and clean separation of concerns.

## Core Principles

This repository must follow these principles:

- The core app must run locally with minimal dependencies.
- Third-party services must be optional in local development.
- External vendors must be abstracted behind internal provider interfaces.
- The monorepo must support multiple deployable apps and services.
- Each deployable app or service must be independently deployable from its own folder.
- Shared logic must live in packages, not be duplicated across apps.
- The system should be production-ready without being overengineered.
- Defaults should be safe, typed, and understandable by a small product team.
- The app should work without the ecosystem.
- The ecosystem should enhance the app, not hold it hostage.

## Core Stack

Use:

- Next.js
- TypeScript
- pnpm workspaces
- Turborepo
- Railway for deployment
- Prisma
- PostgreSQL
- Better Auth
- PostHog for analytics and feature flags
- GlitchTip for error tracking and alerting
- Payload CMS
- Resend for transactional email
- Cloudflare R2 for file storage
- Cloudflare Workers and Queues for async jobs where useful
- Valibot for environment and schema validation
- Effect-TS for the service/runtime layer

## Repo Goals

The repo should support:

- one or more product-facing Next.js apps
- one or more internal or admin apps
- a CMS app using Payload
- optional worker or job services
- shared packages for database, auth, UI, config, analytics, flags, observability, email, storage, and jobs

The monorepo should be designed so new apps can be added easily without rethinking the architecture.

## Required Structure

Use a structure similar to:

```text
apps/
  web/        main customer-facing Next.js app
  admin/      internal or admin app
  cms/        Payload CMS app
  worker/     async or background workers if needed

packages/
  db/             Prisma schema, migrations, seeders, DB client, DB utilities
  auth/           Better Auth configuration and shared auth helpers
  ui/             shared UI components and design primitives
  config/         shared tsconfig, eslint, prettier, env helpers, app config
  analytics/      analytics provider interfaces and PostHog implementation
  flags/          feature flag provider interfaces and PostHog/static implementations
  observability/  GlitchTip integration, structured logging, error helpers
  email/          email interfaces, Resend integration, React Email templates
  storage/        storage interfaces, R2 implementation, local storage implementation
  jobs/           queue/job interfaces, Cloudflare Queue implementation, local inline implementation
  types/          shared domain types if needed
```

## Local Development Requirements

Local development must be easy.

A developer should be able to run the main app with only the minimum required services configured. The app should not fail to boot because optional third-party integrations are missing.

The local-first rule is:

The system must run with only:

- PostgreSQL
- Prisma
- Better Auth required configuration
- Next.js app runtime

Everything else should be able to run in fallback mode.

### Core Mode vs Integrated Mode

Define two operating modes in the repo documentation.

**Core mode** means the app runs with only the minimum essential dependencies:

- Next.js
- PostgreSQL
- Prisma
- Better Auth

**Integrated mode** means external services are enabled as needed:

- PostHog
- GlitchTip
- Payload
- Resend
- Cloudflare R2
- Cloudflare Workers or Queues

Teams should be able to work in Core mode by default during local development.

## Fallback Behavior Requirements

When optional integrations are not configured locally, behavior should degrade gracefully.

### Analytics

If PostHog is not configured:

- analytics calls must become no-ops
- pages and app flows must still work
- developer console logging may be used in dev mode for visibility

### Feature Flags

If PostHog feature flags are not configured or unavailable:

- the app must fall back to static local defaults
- fallback values must be explicit and typed
- a vendor outage must never take down the app

### Observability

If GlitchTip is not configured:

- errors should still be logged to console in development
- observability wrappers should not throw
- app behavior should remain intact

### Email

If Resend is not configured:

- emails should be logged, previewed, or written to a local dev output
- unrelated flows must not break
- templates should still be testable locally

### Storage

If Cloudflare R2 is not configured:

- uploads should use a local storage adapter or mock implementation
- local development should not require remote bucket access

### Jobs and Queues

If Cloudflare Workers or Queues are not configured:

- jobs may run inline or through a lightweight local adapter
- background capabilities should still be testable without cloud infrastructure

## Architecture Rules

### 1. Vendor Abstraction Rule

No application code should depend directly on vendor SDKs unless it is inside the relevant package wrapper.

Examples:

- apps should not call PostHog directly
- apps should not call Resend directly
- apps should not call R2 APIs directly
- apps should not call GlitchTip SDKs directly

Instead, apps consume internal providers from shared packages.

### 2. Required vs Optional Environment Variables

Environment variables must be separated into:

- required core variables
- optional integration variables

Core variables should fail fast if missing.
Optional integrations should not prevent startup when intentionally disabled.

### 3. Strong Typing Rule

All provider interfaces, env parsing, API payloads, flags, and event names must be typed.

Avoid stringly-typed integrations.

### 4. Shared Package Rule

Logic used by multiple apps must live in packages.
Do not duplicate auth logic, env parsing, UI primitives, provider clients, or database utilities inside app folders.

### 5. Minimal Coupling Rule

Payload, auth, storage, analytics, flags, and jobs should be connected intentionally through clear boundaries.
Do not let CMS-specific behavior become the de facto architecture for the whole app.

### 6. Railway Deployment Rule

Each deployable app or service must be runnable and deployable from its own folder.
Monorepo scripts should support selective build and deployment.

### 7. No Direct Vendor Imports in Apps Rule

No app folder should import a third-party vendor SDK directly unless there is a documented exception.

Vendor imports should live inside shared packages only.

### 8. Structured Logging Rule

The system should use an internal logging interface.

At minimum, support:

- `logger.info()`
- `logger.warn()`
- `logger.error()`

Local development can log to console. Production can enrich and forward logs through the observability layer.

## Provider Model

Use a provider or adapter pattern.

Expected abstractions include:

- AnalyticsProvider
- FeatureFlagProvider
- ObservabilityProvider
- EmailProvider
- StorageProvider
- JobProvider
- LoggerProvider if implemented separately

Each should have:

- a production implementation
- a development fallback implementation

Examples:

- PosthogAnalyticsProvider and NoopAnalyticsProvider
- PosthogFeatureFlagProvider and StaticFeatureFlagProvider
- GlitchTipObservabilityProvider and ConsoleObservabilityProvider
- ResendEmailProvider and ConsoleEmailProvider
- R2StorageProvider and LocalStorageProvider
- CloudflareQueueJobProvider and InlineJobProvider

## Database Expectations

Use PostgreSQL with Prisma.

Requirements:

- shared Prisma schema in `packages/db`
- migrations committed to the repo
- seed script included
- clear separation between domain models and app-specific query helpers
- migration flow documented for local and production
- production deploys should use a safe `migrate deploy` flow, not ad hoc schema pushing

### Payload and Database Ownership

If Payload shares the same PostgreSQL cluster, ownership boundaries must be explicit.

Preferred approach:

- same PostgreSQL cluster is acceptable
- ownership of tables and schemas must be clearly documented
- avoid accidental overlap between Prisma-managed tables and Payload-managed tables

## Authentication Expectations

Use Better Auth for product or application authentication.

Requirements:

- shared auth configuration in `packages/auth`
- reusable server and client auth helpers
- session and auth usage documented
- authorization model defined separately from authentication
- include role and permission strategy for app users, admins, and CMS users where needed

Do not rely on ad hoc auth logic inside individual apps.

## CMS Expectations

Use Payload as the CMS in `apps/cms`.

Requirements:

- clean separation between CMS concerns and application concerns
- collections and content models clearly organized
- media strategy integrated with shared storage abstractions where reasonable
- CMS should not become the only place where business logic lives unless explicitly intended
- document how the main app consumes CMS content

## Analytics and Feature Flag Expectations

Use PostHog for:

- analytics events
- product telemetry
- feature flags

Requirements:

- all analytics events should go through an internal analytics layer
- feature flags should go through an internal flag layer
- keep `packages/analytics` and `packages/flags` separate even though both may use PostHog
- typed event names and typed flag keys
- local fallback defaults for feature flags
- app should continue functioning if PostHog is unreachable

## Observability Expectations

Use GlitchTip for:

- error reporting
- alerting
- production issue visibility

Requirements:

- wrap observability behind an internal package
- include helpers for `reportError`, `captureException`, and structured logs
- local mode should fall back to console logging
- observability should support request context where useful

## Email Expectations

Use Resend and React Email.

Requirements:

- email templates live in `packages/email`
- sending logic lives behind an EmailProvider abstraction
- local preview or log mode required
- email templates should be testable without sending real email
- include example transactional emails such as a welcome email or passwordless login email if relevant

## Storage Expectations

Use Cloudflare R2.

Requirements:

- storage logic behind a StorageProvider abstraction
- production implementation for R2
- local implementation for filesystem or mock storage
- uploads should return stable typed metadata
- document bucket strategy, file naming, and URL strategy

## Jobs and Async Expectations

Use Cloudflare Workers and Queues where async execution is useful.

Examples:

- email sending
- webhook processing
- content revalidation
- image or file processing
- retryable tasks
- audit or event fanout

Requirements:

- do not make async infrastructure mandatory for all local work
- use a JobProvider abstraction
- allow inline execution in local development
- document which tasks are synchronous vs asynchronous

### Queue Threshold Rule

Not every async action needs a queue.

Use this default rule:

- synchronous if user-facing and fast
- queued if retryable, slow, or not part of immediate UX

## Tooling Requirements

Include:

- eslint
- prettier
- typecheck
- test scripts
- basic CI-ready commands
- consistent tsconfig strategy
- shared package scripts where useful

Recommended:

- Vitest for unit and integration tests
- Playwright for end-to-end tests

## Environment Strategy

Use a shared environment parsing pattern.

Requirements:

- one consistent env strategy across the monorepo
- clear separation between required core env vars and optional integration env vars
- Valibot-based validation
- app startup should fail fast only for truly required configuration

## Documentation Requirements

The repo must include documentation for:

- folder structure
- local development startup
- Core mode vs Integrated mode
- required vs optional env vars
- database setup and migration flow
- auth architecture
- analytics and feature flag architecture
- storage setup
- queue and job setup
- Railway deployment strategy
- how to add a new app
- how to add a new provider implementation

## Output Expectations for Scaffolding

When scaffolding this repo, provide:

1. Proposed folder structure
2. Package-by-package responsibilities
3. Required and optional environment variables
4. Local development strategy and graceful fallback behavior
5. Provider abstraction design
6. Railway deployment model for monorepo apps
7. Prisma and Postgres setup and migration flow
8. Better Auth integration plan
9. PostHog analytics and feature flag plan
10. GlitchTip observability plan
11. Payload CMS integration plan
12. Resend and React Email plan
13. Cloudflare R2 storage plan
14. Cloudflare Workers and Queues plan
15. Testing and CI plan
16. Phased implementation roadmap
17. Starter code for critical files

## Default Philosophy Statement

This standard exists to ensure future projects begin with a strong foundation.

The repo should not assume every vendor is always available.

The repo should ensure that:

- the core app is stable
- integrations are pluggable
- local development is pleasant
- production concerns are handled cleanly
- future apps can inherit the same standard without friction

## Short Version

Use this as the default mental model:

**The app should work without the ecosystem. The ecosystem should enhance the app, not hold it hostage.**
