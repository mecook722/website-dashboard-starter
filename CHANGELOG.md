# Changelog

All notable changes to this starter repo are documented here. The format is based on
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/); the project will follow
[Semantic Versioning](https://semver.org/spec/v2.0.0.html) once it cuts tagged releases.

## Why this file exists — for clone-and-detach repos

This repo is **cloned and detached, not forked**. Once you detach, you stop receiving our
updates automatically. This changelog is how you catch up: every notable change carries an
**Adopt** note telling a downstream repo (and its coding agent) whether the change is worth
pulling into an already-customized codebase, and how to do it.

- Human-readable entries live here in `CHANGELOG.md`.
- A machine-readable mirror lives in [`changelog/manifest.json`](changelog/manifest.json)
  (same entries, same ids) for agents that want to diff and apply changes deterministically.
  Its shape is documented by [`changelog/manifest.schema.json`](changelog/manifest.schema.json).
- The adoption protocol — how an agent reviews and applies these in a detached repo — is in
  [`docs/updating-from-starter.md`](docs/updating-from-starter.md).
- For the *narrative* of how the current providers came to be (the arc behind these entries), see
  [`docs/template-development/hardening-narrative.md`](docs/template-development/hardening-narrative.md).

Each entry has a stable `changelog-id`. `bun run changelog:check` (run in `check:ci`) keeps
`CHANGELOG.md` and `changelog/manifest.json` in sync — every id must appear in both — and
validates the manifest shape.

**Adopt note legend:** `recommendation` is one of `required` · `recommended` · `optional` ·
`skip`. `automatic` says whether an agent can apply it mechanically (no human judgment needed).
`risk` is the blast radius of adopting it into a customized repo.

## [Unreleased]

### Changed

- **Local-first project lifecycle; simple websites run with no database.** <!-- changelog-id: local-first-lifecycle -->
  Projects start on the user's computer and set up accounts only when publishing. `/project-kickoff`
  asks a few questions (name, type, pages, design, login for apps), removes what the type doesn't need and
  starts a local preview. New `save-to-github` and `go-live` skills hold the deferred steps: GitHub, the
  publishing questions, launch basics, Doppler, Railway, PostHog, Resend and Turnstile, then staging and
  `/pre-launch-check`. `DATABASE_URL`, `BETTER_AUTH_SECRET` and `BETTER_AUTH_URL` are now optional in
  `AppConfig` (still validated when set). Both `CLAUDE.md` files gain a "Talking to the user" section for
  non-engineers.
  **Adopt:** recommended · manual · risk low. Copy the skills and `CLAUDE.md` sections, make the three
  vars optional in `packages/config/src/env.ts`, then run `bun run secrets:generate`.

### Added

- **Admin owns its own OTP login + smart routing (no bounce to the app).** <!-- changelog-id: admin-login-and-routing -->
  Fixes "log in to admin → land in the app." Admin now has its **own** OTP login so login stays on
  admin, and there's **no role-based routing** — each surface honors a safe `callbackURL` else its own
  default via `safeRedirect`. New shared client component **`OtpLoginForm`**
  (`@repo/auth/otp-login-form`) renders on both web and admin; admin passes `showRegisterLink={false}`
  (admins are promoted existing users, not signed up on admin). Admin is restructured into a **route
  group**: `/login` is public under a bare root layout, while `(admin)/` holds the guarded pages +
  chrome. `apps/admin/src/proxy.ts` now sends unauthenticated users to admin's **own**
  `/login?callbackURL=<wanted admin url>` (never the web app) and never redirects `/login` itself
  (avoids a loop). `requireAdminPage`: unauthenticated → admin `/login`; authenticated non-admin →
  web `/dashboard` (not the marketing home). The admin auth client already targets web via
  `NEXT_PUBLIC_BETTER_AUTH_URL`, so OTP works cross-origin. Verified: type-check green, **admin + web
  production builds pass**. Cross-origin cookies need `AUTH_COOKIE_DOMAIN` in production (dev shares
  host-only localhost).
  **Adopt:** recommended · automatic: no · risk: medium — Give admin its own `/login` (shared
  `OtpLoginForm`, `showRegisterLink=false`), move guarded pages under an `(admin)` route group, point
  the admin proxy at admin's own `/login`, and route via `safeRedirect` (callbackURL else default),
  not role. Set `AUTH_COOKIE_DOMAIN` in production. Files: `packages/auth/src/otp-login-form.tsx`,
  `apps/admin/src/app/login/`, `apps/admin/src/app/(admin)/layout.tsx`, `apps/admin/src/proxy.ts`,
  `apps/admin/src/lib/auth.ts`, `packages/auth/src/session.ts`.

- **`docs/patterns` exemplar index + CLAUDE.md auto-load wiring.** <!-- changelog-id: pattern-library-index -->
  Adds [`docs/patterns/README.md`](docs/patterns/README.md) — a **task → canonical-exemplar-to-copy**
  index that is the front door for building a feature. It maps each task (model an error, access the
  DB, define a schema, build a server-action slice, add a vendor integration, track an event) to the
  real, *tested* file to copy, complementing the two existing references (`decision-rules.md` = which
  option to pick; `claude-patterns.md` = how to write it). Seeds it with the P1 exemplars
  (`@repo/errors` tagged errors, `@repo/db` `tryDbOperation` + curated `@repo/db/types`, `@repo/schema`
  branded `idSchema`) alongside the canonical feedback slice and the Effect-service provider pattern.
  Adds matching recipes to `docs/claude-patterns.md` (tagged errors shared-vs-inline, DB access via
  `tryDbOperation`, schemas with branded IDs), and wires both `CLAUDE.md` and the downstream
  product-build template `CLAUDE.md` to point at the index. Exemplars over prose because the code is
  compiling + tested, so the reference can't silently rot the way the reference backend's convention
  docs did. Docs/guidance only; no source or env changes.
  **Adopt:** recommended · automatic: no · risk: none — Adopt `docs/patterns/README.md` as your build
  front door (rows must point at real, tested files); mirror the `CLAUDE.md` pointer so agents open it
  before building; update referenced paths to your equivalents. Files: `docs/patterns/README.md`,
  `docs/claude-patterns.md`, `CLAUDE.md`, `packages/init/templates/product-build/CLAUDE.md`.

- **`@repo/schema` — shared Valibot primitives with branded IDs and pagination.** <!-- changelog-id: repo-schema-package -->
  New package that is the single home for shared, reusable Valibot primitives and codifies the
  convention **schema → `v.InferOutput` → `XT`** (never hand-write a type that has a runtime shape).
  Ships a branded **`idSchema(brand)`** factory so entity IDs are nominal — a `UserId` is not
  assignable to a `ProjectId` at compile time, closing a gap in the reference backend whose IDs were
  all plain `string`. Also `emailSchema`, `nonEmptyString`, and `paginationRequestSchema`
  (`{ limit (1–100, default 20), offset (≥0, default 0) }`) / `paginationResponseSchema`
  (`{ total, limit, offset }`) — deliberately the backend's real `limit`/`offset` shape, not
  `page`/`totalPages`. Unit-tested (accept/reject plus a type-level `expectTypeOf` assertion that two
  brands are non-interchangeable) with a README. Independent package (valibot only); no app call sites
  changed — features adopt it incrementally by importing primitives instead of re-declaring them inline.
  **Adopt:** recommended · automatic: no · risk: low — Add `@repo/schema`, move shared validation
  primitives into it, and adopt branded IDs (`const xIdSchema = idSchema("X")` + inferred `XId`) per
  entity; keep one-off feature schemas colocated with their feature. Files: `packages/schema/src/*`.

- **`@repo/errors` package, typed DB resilience wrapper, and a curated `@repo/db` type surface.** <!-- changelog-id: errors-package-and-db-resilience -->
  Ports three foundational conventions from the reference-backend review (see the concept-review
  reference guide). **(1) `@repo/errors`** — shared `Data.TaggedError` classes (`DbError`,
  `NotFoundError`, `ForbiddenError`, `ValidationError`) plus an `AppError` union, each satisfying the
  `{ _tag, message }` contract `runAction` maps to an `ActionResult`. Codifies the shared-vs-inline
  rule (an error lives here only when a second consumer must catch it by tag; single-use errors stay
  inline at their point of use, like `FeedbackError`) and enforces unique `_tag`s with a test.
  `DbError`'s JSDoc spells out that a DB fault is effectively fatal at the `runAction` boundary and
  should become a defect (`Effect.catchTag("DbError", Effect.die)`) so observability captures it
  rather than leaking a raw message to the client. **(2) `packages/db` resilience factory**
  (`src/resilience.ts`) — `tryDbOperation` wraps a Prisma promise as a typed `Effect<A, DbError>`
  with a per-attempt timeout and exponential-backoff retry limited to transient Postgres codes
  (`P1001`/`P1002`/`P1008`/`P1017`/`P2024`); non-transient failures fail fast; `checkDbHealth`
  round-trips `SELECT 1`. Unit-tested with fake thunks (no real DB). **(3) Curated DB types** —
  `packages/db` no longer does `export * from "@prisma/client"`; a new `src/types.ts` re-exports only
  the intended models plus the `Prisma` namespace at `@repo/db/types`, the single source of truth.
  `packages/types` drops its hand-duplicated `User`/`Session` and re-exports them from `@repo/db/types`
  (`AuthSession` now derived). No app call sites changed (only `prisma` was ever imported from
  `@repo/db`). No new env vars; Core mode untouched.

- **Decision rules for analytics events and error capture.** <!-- changelog-id: analytics-error-decision-rules -->
  Docs-only. Closes the guidance gaps agents hit at every mutation point now that the typed event
  catalog, the `runAction` boundary, and the feedback slice have landed. Adds `docs/decision-rules.md`
  **§7 (Analytics events & error capture)** with two forks: **7a — where to track an event** (a domain
  fact → a server-side catalog event at the mutation point via `packages/analytics/src/events.ts`;
  pageviews/interactions → the client PostHog autocapture provider; nothing else — no PII, and tracking
  is best-effort so it never fails the operation) and **7b — is an error a domain result or a captured
  incident** (tagged Effect errors → returned as an `ActionResult`, never captured; validation misses →
  `ValidationError`, never captured; defects → captured once at the boundary with `{ action: name }`
  context and flattened to generic `InternalError` copy — agents rarely call `captureException`
  directly, `runAction` does; call it yourself only *outside* a `runAction` boundary, e.g. a worker
  consumer/cron). Both forks point at the canonical feedback slice as the worked example —
  `apps/web/src/app/feedback/feedback.ts` (effect core: tagged error, schema, `buildFeedbackEffect`,
  persist-first / best-effort-enqueue via `Effect.catchAll` → `logWarning`) plus
  `apps/web/src/app/feedback/actions.ts` (the `"use server"` boundary exporting only the async
  `submitFeedback`). Adds the two forks to the decision-rules and `CLAUDE.md` quick-index tables;
  updates the `CLAUDE.md` Analytics/Observability bullets (catalog add-schema-first + `object_verb`;
  `runAction` owns `captureException`) and adds a canonical-feature-slice pointer
  (`apps/web/src/app/feedback/`, both files' roles); mirrors the same into the downstream post-init
  `CLAUDE.md`. Adds a *Server action via `runAction`* recipe to `docs/claude-patterns.md` and a
  boundary-helper cross-reference to `docs/architecture.md`. Also (process lesson from merging the
  stack): `bun run build` joins the pre-commit gate in both `CLAUDE.md` files — `next build` catches
  errors type-check can't, e.g. `"use server"` modules may export only async functions — and
  `docs/errors.md` gains that build error + fix under *Build Errors*. No source-code changes, no new
  env vars, Core mode untouched.
  **Adopt:** recommended · automatic: no · risk: none — If you adopted the typed analytics catalog and
  the `runAction` boundary, mirror `docs/decision-rules.md` §7 and the Analytics/Observability
  `CLAUDE.md` bullets so your agents follow the same track-server-side / tagged-error-vs-defect policy;
  adjust `@repo/` references and the feedback-slice paths to your equivalents. Files:
  `docs/decision-rules.md`, `docs/claude-patterns.md`, `docs/architecture.md`, `docs/errors.md`,
  `CLAUDE.md`, `packages/init/templates/product-build/CLAUDE.md`.

- **Canonical feedback feature slice (validate → persist → track → enqueue).** <!-- changelog-id: example-feedback-feature -->
  The reference vertical slice agents copy when building any feature — the first end-to-end consumer
  of `AppRuntime` and the shared service boundaries. Adds a `/feedback` page (session-guarded like the
  dashboard) with a client form using `@repo/ui` + `@repo/copy` (new `feedback` domain), and a
  `submitFeedback` server action built on `runValidatedAction`: a Valibot schema parses the input, then
  an effect **persists** a `Feedback` row via `@repo/db` (Prisma call wrapped in `Effect.tryPromise` →
  tagged `FeedbackError`), **tracks** the typed `feedback_submitted` analytics event at the mutation
  point (PII-free: `surface` + optional `rating`, no message/email), and **enqueues** a
  `send-feedback-ack` job via `@repo/jobs`. Additive Prisma `Feedback` model (id, message, optional
  rating, optional `userId` with `onDelete: SetNull`, createdAt) + migration. New `send-feedback-ack`
  entry in the jobs registry and a real worker handler (`apps/worker/src/handlers.ts`) that sends the
  ack email via the Email service (`Effect.catchAll` → log warning, so a missing provider never crashes
  the job). Core mode fully preserved: with only DB + auth, analytics degrades to noop, jobs to inline
  execution, the ack email to `ConsoleEmailLive`.
  **Adopt:** optional · automatic: no · risk: low — Reference implementation. Copy the feedback slice as
  the template for a real feature (a `runValidatedAction` action that persists/tracks/enqueues, a
  session-guarded page + client form driven by `@repo/copy`, an additive Prisma model + migration, a
  jobs-registry entry + worker handler); replace feedback specifics with your domain. Files:
  `apps/web/src/app/feedback/{page,layout}.tsx`, `apps/web/src/app/feedback/{feedback,actions}.ts`,
  `apps/web/src/lib/feedback-job.ts`,
  `packages/copy/src/feedback.ts`, `packages/db/prisma/schema.prisma`, `packages/jobs/src/registry.ts`,
  `apps/worker/src/handlers.ts`, `e2e/feedback.spec.ts`.

- **`runAction` server-action boundary + error-capture wiring.** <!-- changelog-id: run-action-boundary -->
  Makes the optimal error path the easy path. `AppRuntime` was composed but no app code used it,
  `Observability.captureException` had no callers, and there were no error boundaries. Adds
  `apps/web/src/lib/action.ts`: `runAction(name, effect)` runs an Effect via `AppRuntime.runPromise`
  and returns a client-safe `ActionResult<T>` discriminated union. Expected **tagged** failures map to
  `{ ok:false, error:{ code:_tag, message } }` and are **not** captured (domain outcomes); **defects**
  are captured to observability with `{ action: name }` context and flattened to a generic
  `InternalError` so nothing internal leaks. `runValidatedAction(name, schema, rawInput, build)` parses
  with Valibot first (`ValidationError`, never captured). Adds Next.js `global-error.tsx` + `error.tsx`
  (Sentry `captureException` in `useEffect`, extending the existing instrumentation boundary — a no-op
  in Core mode with no DSN), a generic-copy `errors` domain in `@repo/copy`, and routes worker cron/
  consumer Effect failures to `Observability.captureException` (worker gains `@repo/observability`;
  Core mode falls back to `ConsoleObservabilityLive`). No new env vars; Core mode preserved.
  **Adopt:** recommended · automatic: no (adjust `@repo/` references to your scope) · risk: low —
  Copy `apps/web/src/lib/action.ts` + its test, the `errors` copy domain, the two error boundaries,
  and the worker capture wiring. Files: `apps/web/src/lib/action.ts`, `apps/web/src/app/global-error.tsx`,
  `apps/web/src/app/error.tsx`, `packages/copy/src/errors.ts`, `apps/worker/src/index.ts`,
  `apps/worker/src/cron-weekly.ts`.

- **Typed analytics event catalog (Valibot registry).** <!-- changelog-id: analytics-event-catalog -->
  `packages/analytics` gains an event catalog (`packages/analytics/src/events.ts`) that mirrors the
  job registry: a Valibot object schema per event name, the **single source of truth** for
  server-side / service-layer events. `Analytics.track` is retyped from
  `track(event: string, properties?: Record<string, unknown>)` to
  `track<E extends EventName>(event: E, properties: EventProperties<E>)`, so an agent **can't emit an
  event without declaring it first** — the name and every property key are checked at compile time,
  and a `parseEventProperties(event, props)` helper (the analytics counterpart to jobs'
  `parseJobData`) re-validates at the boundary in the PostHog layer before `capture`, so malformed
  payloads fail loudly instead of shipping bad data. The naming convention (`object_verb` snake_case,
  PostHog style) and payload rules (snake_case keys, no PII beyond the schema, flat primitives) live
  in the `events.ts` header comment — the canonical guidance agents read when adding an event. Seeded
  with two example events (`user_signed_up`, `feedback_submitted`) as copy templates; the auth flow is
  **not** wired to emit them. The client-side PostHog provider (`apps/web` autocapture/pageviews) is
  untouched. Core mode is unchanged: `NoopAnalyticsLive` still logs to console.
  **Adopt:** recommended · automatic: no · risk: low — Copy `events.ts`, add `valibot` to
  `@repo/analytics`, retype `Analytics.track` to the generic `<E extends EventName>` signature, and
  call `parseEventProperties` in your PostHog layer before `capture`. Replace the seed events with your
  own; keep the header-comment convention. Any existing `track('free_form_string', …)` call sites must
  be declared in the catalog first. Files: `packages/analytics/src/{events,service,posthog,index}.ts`,
  `packages/analytics/package.json`, `docs/claude-patterns.md`, `docs/architecture.md`.

- **Railway marketplace template runbook.** <!-- changelog-id: railway-template-runbook -->
  Adds `docs/railway-template.md` — how to publish this repo as a one-click _Deploy on Railway_
  template. A Railway template is a **dashboard object that points at this repo** (single repo, no
  fork), so the per-service `apps/*/railway.json` and your daily build flow are untouched (and we
  deliberately skip Railway IaC, which would force deleting them). Covers two tiers (**Core** =
  web + Postgres; **Full** = web + admin + cms + worker + Postgres + Redis), the per-service
  config-path setup for the Bun-workspace monorepo, and the env-var → template-variable mapping
  (`${{secret(32)}}` for generated secrets, `${{Postgres.DATABASE_URL}}`/`${{Redis.REDIS_URL}}`
  references, `${{RAILWAY_PUBLIC_DOMAIN}}` for auth URLs, optionals left blank) — so a Core deploy
  needs zero input. `docs/deployment.md` and the README/CLAUDE docs indexes point at it.
  **Adopt:** optional · automatic: no · risk: none — Reference runbook; nothing to apply unless you
  publish your own Railway template. Files: `docs/railway-template.md`, `docs/deployment.md`, `README.md`.

- **`.env`-first secrets provider — and it's now the default.** <!-- changelog-id: env-first-provider -->
  Adds a third secret provider, `env`, for running with **no secret manager**: values live directly in
  `.env` / `apps/<app>/.env.local` and your host's dashboard (e.g. Railway). The CLI now **defaults to
  `env`** when no `.secrets-provider` is set (was 1Password), so a fresh clone or a one-click deploy works
  without installing `op`/`doppler`. Under `env`, `.env.template` renders as plain `KEY=` lines and
  `secrets:pull`/`secrets:push` are friendly no-ops; `secrets:switch env` selects it explicitly and
  `init --secrets none` now maps to it (previously it left the CLI on the 1Password default). The
  provider resolution is extracted into a pure `resolveProviderName` for testability. First slice of the
  Railway-template work.
  **Adopt:** recommended · automatic: no · risk: low — Pull in `adapters/env.ts`, the `resolveProviderName`
  helper, the `env` cases in `resolve.ts`/`switch.ts`, the env branches in `pull`/`push`/`generate`, and
  the `init --secrets none → env` fix. **Note the default flip:** if you rely on the old implicit 1Password
  default, write `1password` to `.secrets-provider` explicitly. Files: `packages/secrets/src/**`,
  `scripts/init.ts`, `docs/secrets.md`.

- **`Effect.fn` for standalone effects; arrow wrappers only when capturing scope.** <!-- changelog-id: effect-fn-rule -->
  Codifies an Effect-TS style rule across the repo's agent-facing guidance (`CLAUDE.md`, the product-build
  `CLAUDE.md` template, `docs/architecture.md`, `docs/claude-patterns.md`): prefer
  `Effect.fn(function* (params) { ... })` for standalone, reusable utility effects (named for tracing/spans);
  use an arrow wrapper `(params) => Effect.gen(...)` **only** when the effect closes over external lexical
  scope (a layer's `client`/`config`) or wraps a dynamic callback. Docs-only and forward-looking — the
  existing layer-method closures already match the documented exception, so no code changed.
  **Adopt:** recommended · automatic: no · risk: none — If your repo uses Effect, copy the rule block into
  your Effect guidance. Files: `CLAUDE.md`, `docs/architecture.md`, `docs/claude-patterns.md`.

- **`init` swaps in a product-build `CLAUDE.md` + `README`.** <!-- changelog-id: init-doc-swap -->
  The repo's two top-level orientation docs are aimed at *building the template*. `bun run init`
  now swaps them for product-team versions: the template-dev `CLAUDE.md`/`README` are archived
  under `docs/template-development/`, and product-build versions (decision-rules front-and-center,
  Core-mode framed as a dev/CI ergonomic + promote-a-provider, Deciduous reduced to an optional
  pointer) are promoted to the root and flow through the rename. Pure `planDocSwap`/`applyDocSwap`
  (TDD'd); idempotent (no-op on `--repair`); previewed by `--dry-run`; the product-build sources
  live under `packages/init/templates/` so their `@repo/` placeholders never trip `--verify`.
  **Adopt:** optional · automatic: no · risk: low — Specific to a freshly-cloned template; a
  long-detached repo has already chosen its own root docs. Files: `packages/init/src/swap.ts`,
  `packages/init/templates/product-build/CLAUDE.md`, `packages/init/templates/product-build/README.md`,
  `scripts/init.ts`.

- **Shared "when to use what" decision-rules matrix.** <!-- changelog-id: decision-rules-doc -->
  Adds `docs/decision-rules.md` — a single matrix making the repo's architectural forks legible
  to coding agents and humans: job vs inline (`@repo/jobs`), copy vs CMS, flag vs env var vs
  hardcode, provider vs inline, email inline vs enqueue, and the Core-mode degrade-or-fail-loud
  invariant (with the template-dev vs product-build audience split). `CLAUDE.md` →
  *Domain-Specific Rules* now points at it.
  **Adopt:** recommended · automatic: no (adjust `@repo/` references to your scope) · risk: none —
  Copy `docs/decision-rules.md` and the pointer block atop *Domain-Specific Rules* in `CLAUDE.md`.
  Files: `docs/decision-rules.md`, `CLAUDE.md`.

- **Changelog + self-update mechanism for detached repos.** <!-- changelog-id: changelog-mechanism -->
  Adds this `CHANGELOG.md`, a machine-readable `changelog/manifest.json` (+ JSON Schema), a
  `changelog:check` drift gate wired into `check:ci`, and `docs/updating-from-starter.md`
  describing how a detached repo's agent should review and adopt upstream changes.
  **Adopt:** recommended · automatic: no (one-time setup) · risk: none —
  Copy `CHANGELOG.md`, `changelog/`, `scripts/changelog-check.ts`, and
  `docs/updating-from-starter.md`; add the `changelog:check` script to `package.json` and fold
  it into your `check:ci`. Files: `CHANGELOG.md`, `changelog/manifest.json`,
  `changelog/manifest.schema.json`, `scripts/changelog-check.ts`,
  `docs/updating-from-starter.md`, `package.json`.

- **Hardening plan captured.** <!-- changelog-id: hardening-plan-doc -->
  Adds `docs/starter-repo-hardening-plan.md`, the architecture review and prioritized (P0–P2)
  plan driving the current hardening work.
  **Adopt:** optional · automatic: n/a · risk: none — Reference material only; no action needed
  in detached repos. Files: `docs/starter-repo-hardening-plan.md`.

- **SMTP email layer so `kickoff --email` delivers to Mailpit.** <!-- changelog-id: smtp-email-layer -->
  Adds `SmtpEmailLive` (nodemailer, `Layer.scoped`) and a new `SMTP_URL` env var.
  `resolveEmailLayer` now prefers `SMTP_URL` over `RESEND_API_KEY` over Console, all gated through
  `isActiveValue`. `kickoff --email` writes `SMTP_URL=smtp://localhost:1025` instead of a fake
  `RESEND_API_KEY=local-mailpit`, so local mail is captured by Mailpit (UI :8025) instead of failing
  against the real Resend API. `react:` payloads are rendered to HTML via `@react-email/render`.
  **Adopt:** recommended · automatic: no · risk: low — Add `nodemailer` + `@react-email/render` to
  `@repo/email`, copy `src/smtp.ts`, add the `SMTP_URL` branch to `resolveEmailLayer` (ahead of
  Resend), declare `SMTP_URL` via `secrets:declare`, and update the `kickoff --email` env block to
  write `SMTP_URL` instead of a placeholder Resend key. Files: `packages/email/src/smtp.ts`,
  `packages/email/src/index.ts`, `packages/email/package.json`, `packages/config/src/env.ts`,
  `scripts/kickoff.sh`.

- **Local S3-compatible storage via MinIO.** <!-- changelog-id: storage-local-minio -->
  The S3 storage layer (already the AWS S3 SDK) is generalized into `S3StorageLive` with an
  `endpoint` + `forcePathStyle` override; `R2StorageLive` becomes a thin wrapper. A new `S3_ENDPOINT`
  env var and a tested `selectStorageBackend` give precedence **real R2 creds → S3-against-MinIO
  (`S3_ENDPOINT`) → `LocalStorage` filesystem**. docker-compose gains a `storage` profile (MinIO +
  bucket bootstrap) and `kickoff --minio` wires it (reusing the `R2_*` credential vars). A storage
  round-trip integration test is gated behind `S3_ENDPOINT` so CI/Core stay green without MinIO.
  **Adopt:** optional · automatic: no · risk: low — Generalize your S3 layer with the
  `S3_ENDPOINT`/`forcePathStyle` override and the middle precedence tier in `resolveStorageLayer`;
  declare `S3_ENDPOINT`; add the MinIO `storage` profile to docker-compose and the `--minio` flag.
  Files: `packages/storage/src/r2.ts`, `packages/storage/src/index.ts`, `packages/config/src/env.ts`,
  `docker-compose.yml`, `scripts/kickoff.sh`.

- **BullMQ/Redis jobs layer + worker consumer.** <!-- changelog-id: jobs-bullmq-redis -->
  Adds `BullMQRedisJobsLive` (Queue producer, `Layer.scoped`) and `startJobWorker` (a BullMQ
  `Worker` that drains `starter-jobs`), a shared Valibot **job registry** so enqueue and consume
  agree on payload shapes, and a `REDIS_URL` env var. Factory precedence is now **`REDIS_URL` →
  Cloudflare creds → Inline**. `apps/worker` runs as a long-running consumer when `REDIS_URL` is set.
  docker-compose gains a `jobs` profile (Redis) and `kickoff --jobs` wires it. Cloudflare Queues are
  demoted to a [recipe](docs/recipes/cloudflare-queues.md) (they need a Cloudflare Worker consumer).
  **Adopt:** optional · automatic: no · risk: low — Add `bullmq` + `ioredis` to `@repo/jobs` (pin
  `ioredis` to BullMQ's exact version), copy `src/bullmq.ts` + `src/registry.ts`, add the `REDIS_URL`
  branch to `resolveJobsLayer` (ahead of Cloudflare), wire the worker consumer, declare `REDIS_URL`,
  and add the `jobs` docker-compose profile + `--jobs` flag. Core mode is unchanged (`InlineJobsLive`).
  Files: `packages/jobs/src/bullmq.ts`, `packages/jobs/src/registry.ts`, `packages/jobs/src/index.ts`,
  `apps/worker/src/index.ts`, `apps/worker/src/handlers.ts`, `docker-compose.yml`, `scripts/kickoff.sh`.

- **PostHog observability via the Sentry SDK.** <!-- changelog-id: observability-sentry-sdk -->
  Adds `@sentry/nextjs` exception capture to `apps/web` — server/edge/client instrumentation files
  (`instrumentation.ts`, `instrumentation-client.ts`, `sentry.server.config.ts`,
  `sentry.edge.config.ts`) that init Sentry only when `NEXT_PUBLIC_SENTRY_DSN` is set. Browser
  exceptions are forwarded into PostHog via `posthog.sentryIntegration({ sendExceptionsToPostHog:
  true })`, respecting PostHog's consent. A pure `sentryDsn()` gate lives in
  `@repo/observability/sentry`; the `Observability` Effect service is unchanged (manual capture, still
  PostHog/Console). **Core mode unchanged:** with no DSN, Sentry never initializes.
  **Adopt:** optional · automatic: no · risk: low — Add `@sentry/nextjs` to your web app, copy the
  four instrumentation files (gate on `sentryDsn(process.env.NEXT_PUBLIC_SENTRY_DSN)`), declare
  `NEXT_PUBLIC_SENTRY_DSN`, and add `posthog.sentryIntegration` to the client `Sentry.init`. Set a
  real Sentry DSN to activate; source-map upload (`withSentryConfig` + auth token) is left as an
  opt-in. Files: `apps/web/src/instrumentation.ts`, `apps/web/src/instrumentation-client.ts`,
  `apps/web/src/sentry.server.config.ts`, `apps/web/src/sentry.edge.config.ts`,
  `packages/observability/src/sentry.ts`, `apps/web/package.json`, `packages/config/src/env.ts`.

- **Payload 3 CMS scaffolded in `apps/cms` (boots).** <!-- changelog-id: cms-payload-scaffold -->
  `apps/cms` was a placeholder; it's now a working Payload 3 app (admin at `/admin`, REST + GraphQL
  APIs) embedded in Next.js. Payload's Postgres adapter uses `schemaName: "payload"`, so its tables
  live in a dedicated schema **isolated from Prisma's `public` schema** — two independent migration
  systems sharing one `DATABASE_URL`, no collisions. Includes `Users` (Payload's own editor auth,
  separate from the Better Auth `User` table) and `Media` (local-disk uploads; R2 comes in a later
  PR) collections, the `(payload)` route group, and `withPayload` wiring. Next was bumped to
  `^16.2.6` to satisfy `@payloadcms/next`'s peer dependency (`>=16.2.6 <17`). New `PAYLOAD_SECRET`
  (sensitive) and `PAYLOAD_PUBLIC_SERVER_URL` env vars, both `cms`-scoped. The cms `next build`
  passes; the live `/admin` boot against a migrated DB is exercised by the CMS e2e in a later PR.
  **Core-safe:** `apps/web`/`apps/admin` are unaffected and the CMS is fully optional — content model,
  web consumption, and R2 media + tests/CI land in the next two CMS PRs.
  **Adopt:** optional · automatic: no · risk: medium — Scaffold Payload 3 in your cms app with a
  postgres adapter using `schemaName` to isolate it from Prisma; bump Next to `>=16.2.6`; declare
  `PAYLOAD_SECRET`/`PAYLOAD_PUBLIC_SERVER_URL`. Files: `apps/cms/src/payload.config.ts`,
  `apps/cms/src/collections/*`, `apps/cms/src/app/(payload)/**`, `apps/cms/next.config.ts`,
  `apps/cms/package.json`, `apps/{web,admin}/package.json`, `packages/config/src/env.ts`.

- **CMS content model + graceful web consumption.** <!-- changelog-id: cms-content-model -->
  Adds a `Pages` collection (title, unique/indexed slug, lexical body, public read) — the canonical
  editor-owned **content** example, the boundary counterpart to `packages/copy` (developer-owned UI
  strings). A dev seed (`bun run --filter @repo/cms seed`) creates a first admin + sample `home` page
  idempotently. `apps/web` gets a **graceful-degradation** read path: `getCmsPage(slug)` fetches a
  page from the CMS REST API and returns `null` when `CMS_URL` is unset/placeholder or the CMS is
  unreachable, so the web app **never hard-requires the CMS being deployed**. New `CMS_URL` env
  (web-scoped); `apps/web` gains a Vitest setup for the TDD'd helper.
  **Adopt:** optional · automatic: no · risk: low — Add a Payload content collection; read it from
  your app via an HTTP helper that returns null on failure (fall back to `packages/copy`); declare
  `CMS_URL`. Files: `apps/cms/src/collections/Pages.ts`, `apps/cms/src/seed.ts`,
  `apps/web/src/lib/cms.ts`, `apps/web/package.json`, `packages/config/src/env.ts`, `docs/database.md`.

- **CMS media via R2 + the `/admin` boot e2e.** <!-- changelog-id: cms-r2-media -->
  Payload `Media` uploads route through Cloudflare R2 via `@payloadcms/storage-s3`, gated on the
  already-`cms`-scoped `R2_*` vars being active — unset → local disk (Core-safe). Adds a Vitest
  config/collection-shape test to `apps/cms` and `e2e/cms.spec.ts`, which navigates to `/admin` and
  asserts the Payload admin boots against a real Postgres (Payload auto-pushes its `payload`-schema
  tables on first dev boot). A cms `webServer` entry joins `playwright.config` and `PAYLOAD_SECRET`
  the e2e CI env — this is the live in-CI boot proof. Completes the 3-PR CMS workstream.
  **Adopt:** optional · automatic: no · risk: low — Add `@payloadcms/storage-s3` gated on your R2
  creds; add a cms collection test + an `/admin` boot e2e (cms webServer + `PAYLOAD_SECRET` in CI).
  Files: `apps/cms/src/payload.config.ts`, `apps/cms/src/collections/collections.test.ts`,
  `apps/cms/package.json`, `e2e/cms.spec.ts`, `playwright.config.ts`, `.github/workflows/ci.yml`.

### Removed

- **Secret providers trimmed to `env` (default) + Doppler — 1Password and Bitwarden removed.** <!-- changelog-id: trim-secret-providers -->
  The lineup is now `env` (the `.env`-first default — clones / one-click Railway) and `doppler` (its
  native Railway integration). 1Password and the legacy Bitwarden kickoff option didn't fit the
  Railway story, so they're gone: the TS CLI's `ProviderName`, `resolve`, `switch`, and `generate`
  drop 1Password; `packages/secrets/src/adapters/onepassword.ts`, `scripts/secrets/1password.sh`, and
  `scripts/secrets/bitwarden.sh` are deleted; the config `providerRefs` type narrows to `doppler`;
  `init` drops the 1Password choice (its "none" option is relabeled **Env**); `kickoff` drops
  `--secrets=1password` and `--secrets=bitwarden`; and the docs/`op://` references are removed or
  pointed at Doppler. No behavior change for `env`/`doppler` users; anyone who had
  `.secrets-provider=1password` now resolves to the `env` default. (`scripts/secrets/manual.sh`
  remains for kickoff.)
  **Adopt:** optional · automatic: no · risk: low — If you used neither, nothing to do. If you used
  1Password, switch to `doppler` (or stay on `env`) and remove any `op://` refs. Files:
  `packages/secrets/src/**`, `packages/config/src/meta.ts`, `scripts/init.ts`, `scripts/kickoff.sh`,
  `scripts/secrets/`, `docs/secrets.md`, `docs/deployment.md`.

### Fixed

- **Railway deployment docs corrected so the per-service `railway.json` is actually used.** <!-- changelog-id: railway-deploy-docs-accuracy -->
  `docs/deployment.md` told you to set each service's **Root Directory** to `apps/<app>` and claimed a
  service "picks up the `railway.json` in its Root Directory" — both wrong for our shared Bun workspace
  and contradicting Railway's docs (a Root Directory *isolates* the service to that folder, breaking the
  workspace `bun install --filter` build; and the Railway Config File **does not** follow the Root
  Directory — it needs an **absolute** path). That mismatch is the likely reason AI agents abandon the
  code config and hand-roll build/start. Now: lead with `railway.com/new → Deploy from GitHub`
  (auto-detects the Bun monorepo and wires each `apps/<app>/railway.json`); the manual path keeps Root
  Directory = repo root and sets each service's config-as-code path to the absolute `/apps/<app>/railway.json`;
  and a prominent **agent callout** says use the code config, never hand-roll, and notes the CLI can't set
  those two fields (dashboard/API only). `railway-template.md` aligned to absolute paths + the import tip.
  **Adopt:** recommended · automatic: no · risk: none — Docs-only. If you followed the old steps, move
  Root Directory back to repo root and set the absolute config-as-code path. Files: `docs/deployment.md`,
  `docs/railway-template.md`.

- **`db:*` scripts load the root `.env` when run through `bun --filter`.** <!-- changelog-id: db-scripts-env-file -->
  `bun run db:migrate` (and friends) run the `@repo/db` script with the working directory at
  `packages/db`, so Prisma looked for `packages/db/.env` and missed the root `.env` → no
  `DATABASE_URL`. The local scripts that read the DB — `db:migrate`, `db:seed`, `db:studio`, and a new
  root **`db:push`** — now pass `--env-file=.env`. Left alone: `db:generate` (reads the schema, not the
  DB) and `db:migrate:deploy` (runs on Railway with platform env, no `.env`). Verified bun ignores a
  missing `--env-file`, so CI and Railway (no `.env`) are unaffected. `docs/database.md` reverts its
  `db:push` row to `bun run db:push`.
  **Adopt:** recommended · automatic: no · risk: none — Add `--env-file=.env` to your local `db:*`
  scripts. Files: `package.json`, `docs/database.md`, `CLAUDE.md`.

- **Production login loop: edge proxy missed the `__Secure-` session cookie.** <!-- changelog-id: secure-session-cookie-prefix -->
  Better Auth prefixes the session cookie with `__Secure-` whenever its base URL is `https`
  (`__Secure-better-auth.session_token`), but the edge proxies (`apps/web/src/proxy.ts`,
  `apps/admin/src/proxy.ts`) hardcoded the unprefixed dev name. In production: login succeeds → the
  redirect to `/dashboard` hits the proxy → the proxy can't see the cookie → it bounces back to
  `/login`. A silent ping-pong with no errors; http/CI never reproduce it (no prefix over http). It
  fails **closed** (bounces valid sessions) — a login-breaking availability bug, not a security hole
  (the layout `requireSession()` guard is unaffected). Fix: a new **edge-safe** `@repo/auth/cookies`
  helper, `hasSessionCookie(cookies)`, checks **both** names (`SESSION_COOKIE_NAMES`); both proxies use
  it; `packages/auth` gains a vitest regression test. Also reconciles `docs/auth.md` — a prior doc pass
  wrongly said there's "no middleware"; it's `proxy.ts` (Next.js 16's renamed middleware), so route
  protection is two layers (edge presence-check + authoritative layout guard).
  **Adopt:** required · automatic: no · risk: low — **Every clone deployed over https has this bug.**
  Add an edge-safe helper that checks both cookie names and use it in your `proxy.ts`. Files:
  `packages/auth/src/cookies.ts`, `apps/web/src/proxy.ts`, `apps/admin/src/proxy.ts`, `docs/auth.md`.

- **Docs corrected against the code (secrets workflow, `db:push`, auth guard, deps, CI e2e).** <!-- changelog-id: docs-accuracy-fixes -->
  A doc audit found drift. The env-var instructions in `claude-patterns.md`, `providers.md`,
  `adding-a-provider.md`, and `auth.md` now route through `bun run secrets:declare` instead of
  hand-editing the generated `.env.example`/`.env.template`/`env.ts` (which fails `check:ci`).
  `database.md`'s `db:push` → `bun run --filter @repo/db push`. `auth.md` drops a route-protection
  middleware layer that doesn't exist (it's the `requireSession()` layout guard). `providers.md`
  Sentry files are in `apps/web/src/`. `adding-a-provider.md`'s factory example uses the `AppConfig`
  pattern. `architecture.md` scopes the graceful-degradation claim to the client analytics/flags layers
  and fixes the jobs/email/analytics dependency columns. `testing.md` adds the CI e2e job + admin/cms
  specs. `welcome/index.html`'s jobs card → BullMQ/Redis. `deployment.md`'s worker secret → `REDIS_URL`.
  **Adopt:** optional · automatic: no · risk: none — Apply the equivalent fixes if your detached docs
  inherited the same drift, notably routing env-var additions through `secrets:declare`. Files: `docs/`.

- **Root `wrangler.toml` trimmed to emulation-only (dropped the orphaned queue consumer).** <!-- changelog-id: wrangler-emulation-only -->
  The file declared a `[[queues.consumers]]` binding, but this repo has **no** Cloudflare Worker
  (`apps/worker` is a Railway Cron) and accesses Cloudflare as external services — storage via the S3
  SDK (`R2_*`/`S3_ENDPOINT`), the jobs producer via HTTP (`CLOUDFLARE_QUEUE_URL`) — never via Worker
  bindings. So the consumer binding was dead (no entrypoint backs it) and the queue *consumer* is, per
  [`docs/recipes/cloudflare-queues.md`](docs/recipes/cloudflare-queues.md), a **separate** Worker you
  deploy yourself with its own config. Removed the consumer block and rewrote the header comment to say
  the file is local R2 + queue-**producer** bindings for emulation only. Kept at root (it's repo-wide
  local-dev infra, like `docker-compose.yml`).
  **Adopt:** optional · automatic: yes · risk: none — If you copied the root `wrangler.toml`, delete its
  `[[queues.consumers]]` block; the consumer belongs in your separate Cloudflare Worker. Files:
  `wrangler.toml`.

- **Core mode is now placeholder-safe across every provider factory.** <!-- changelog-id: core-mode-placeholder-safety -->
  Provider factories gated their production layer on bare env truthiness, so generated
  `changeme-*` placeholders (and a copied `.env.example`) silently activated fake integrations.
  Added `isActiveValue` / `isPlaceholderValue` / `firstActiveValue` to `@repo/config`; routed
  `isIntegrationEnabled` and all six factory resolvers (`resolveAnalyticsLayer`,
  `resolveFeatureFlagsLayer`, `resolveObservabilityLayer`, `resolveEmailLayer`,
  `resolveStorageLayer`, `resolveJobsLayer`) through it; `parseEnv` now warns on placeholder
  values; `.env.example` leaves optional integration vars blank (only required sensitive vars keep
  a `changeme-` placeholder); the dev status page flags ignored placeholders; storage now requires
  all four R2 vars. Core-only fallback tests added for every factory.
  **Adopt:** recommended · automatic: no · risk: low — Pull the `isActiveValue`/`firstActiveValue`
  helpers into your `@repo/config` and gate every provider factory's enable check through them so
  placeholder/empty env values can't activate production layers; regenerate `.env.example` so
  optional vars are blank, and review any custom factories you added. Files:
  `packages/config/src/env.ts`, `packages/{analytics,flags,observability,email,storage,jobs}/src/index.ts`,
  `packages/secrets/src/commands/generate.ts`, `apps/web/src/app/dev/page.tsx`.

### Changed

- **Passwordless OTP-only auth (removed email+password).** <!-- changelog-id: passwordless-otp-auth -->
  Email OTP is now the sole credential. Removed the `emailAndPassword` block from `server.ts` and set
  the `emailOTP` plugin to `disableSignUp: false`, so verifying an OTP for a new email **creates the
  account and signs in in one call**. Verified against `better-auth@1.6.2`: `signIn.emailOtp({ email,
  otp, name })` creates the user with that `name` on first-time registration. `/register` is now a
  server page + client `RegisterForm` (collect name+email → send code → `signIn.emailOtp` with name);
  the login form is OTP-only (removed the password method/toggle). Dropped the `otp-signin` flag (only
  one method now), the dead `/sign-in/email` + `/sign-up/email` rate rules, and the mutually-exclusive
  `sendVerificationOnSignUp`/`overrideDefaultEmailVerification` flags. Updated `e2e/auth.spec.ts` and
  `docs/auth.md`. **Consequence:** email deliverability now gates *every* login, not just sign-up — a
  working email transport (Resend) is a required setup step, not optional. Closes findings 24 & 26.
  **Adopt:** optional · automatic: no · risk: medium — Want passwordless? Remove `emailAndPassword`,
  set `emailOTP` `disableSignUp: false`, and pass `name` to `signIn.emailOtp` in your register flow.
  Rely on passwords? Skip it. Either way, with OTP-only, ensure a real email transport is configured
  before deploy. Files: `packages/auth/src/{server,client}.ts`, `apps/web/src/app/{register,login}/*`.

- **Template-development docs moved under `docs/template-development/`.** <!-- changelog-id: template-development-archive -->
  The three docs about how the *template itself* was built — `golden-repo-standard.md` (was repo root),
  `hardening-narrative.md`, and `starter-repo-hardening-plan.md` (were under `docs/`) — now live in
  `docs/template-development/`, each carrying an "archived template-development record" banner. Live
  references (CHANGELOG intro, the README docs index, and the docs' own cross-links) were updated.
  This pre-stages the folder that `init`'s doc-swap already archives the template-dev `CLAUDE.md`/`README`
  into, so after `init` a downstream repo's `docs/template-development/` holds the full template-dev set.
  **Adopt:** skip · automatic: no · risk: none — Template-internal doc housekeeping; a detached repo has
  its own docs. Files: `docs/template-development/`, `CHANGELOG.md`, `README.md`.

- **Public README restructured for a faster first read.** <!-- changelog-id: readme-viber-restructure -->
  Leads with a hero + a 30-second start + "point your AI at it"; the architecture diagram, provider
  matrix, full copy-paste AI prompts, and the Supabase comparison move below. No substance dropped —
  pure reorder. A Railway one-click Deploy button is stubbed as a TODO pending the marketplace template.
  **Adopt:** skip · automatic: no · risk: none — Cosmetic to the template's own README; your detached
  repo has its own. Files: `README.md`.

- **`secrets:pull` is topology-aware on Doppler (Common + per-service, `dev_personal`-aware).** <!-- changelog-id: doppler-topology-pull -->
  Pull used to resolve every var from a single linked Doppler project. It now reads the Common +
  per-service topology: for each app it merges the **shared** vars from `<prefix>-common` and the app's
  **own** vars from `<prefix>-<app>` into `apps/<app>/.env.local` (one bulk download per project,
  cached). Per project it reads the **`dev_personal`** branch config when one exists — your personal
  local overrides, which inherit `dev` — otherwise plain `dev` (staging/production unchanged). This is
  what lets the same var name carry a different value per service locally, the same way it does in prod.
  `REPLACE_ME`/empty placeholders are skipped so unconfigured vars stay on their Core fallback. Pure
  `appPullGroups(manifest, base, app)` (grouping an app's vars by source project) and `parseDopplerEnv`
  are unit-tested; the 1Password/manual single-source path is unchanged. **Completes the Doppler→Railway
  topology feature** (#15 scaffold, #16 setup-wiring, this slice the local-dev pull).
  **Adopt:** optional · automatic: no · risk: low — Only relevant if you use Doppler with the
  per-service topology. Files: `packages/secrets/src/topology.ts`,
  `packages/secrets/src/adapters/doppler.ts`, `packages/secrets/src/commands/pull.ts`,
  `docs/secrets.md`.

- **Choosing Doppler in setup now sets the provider + offers the scaffold; new `secrets:railway-plan` helper.** <!-- changelog-id: doppler-setup-wiring -->
  Previously `bun run init` recorded the Doppler choice in `.initialized` but never set the active
  provider (the secrets CLI stayed on its 1Password default) and never bootstrapped anything. Now,
  choosing Doppler in `init` (or `kickoff --secrets=doppler`) writes `.secrets-provider` via
  `secrets:switch` (which also regenerates `.env.template` in Doppler's ref format), and `init`
  interactively **offers to run `doppler:bootstrap`** to scaffold the Common + per-service projects.
  Adds `bun run secrets:railway-plan` — a read-only helper that prints the Doppler-project →
  Railway-service wiring map (`<prefix>-common` → all services; each `<prefix>-<service>` → its Railway
  service) for Doppler's native Railway integration. Docs reposition `railway:sync` as the
  **non-Doppler / provider-neutral** path. (Local-dev `pull` merge of Common + service is the next
  slice.)
  **Adopt:** optional · automatic: no · risk: low — Only relevant if you use Doppler. Pull the
  `init`/`kickoff` provider-setting + scaffold offer and the `secrets:railway-plan` command. Files:
  `scripts/init.ts`, `scripts/kickoff.sh`, `packages/secrets/src/commands/railway-plan.ts`,
  `packages/secrets/src/bin/secrets.ts`, `package.json`, `docs/secrets.md`, `docs/deployment.md`.

- **`doppler:bootstrap` scaffolds a Common + per-service Doppler project topology.** <!-- changelog-id: doppler-topology-scaffold -->
  Previously it created a single Doppler project with flat `dev/stg/prd` configs holding every var.
  It now scaffolds **topology C**: a `<prefix>-common` project (shared vars) plus one
  `<prefix>-<service>` project per service that has its own vars (web/admin/cms/worker), each with
  `dev/stg/prd` configs and `REPLACE_ME` placeholders routed by the manifest `scope`
  (`shared`→Common, single-service→that project, subset→each listed service's project — which is what
  lets the same var name carry a different value per service, e.g. `NEXT_PUBLIC_SITE_URL`). Placement
  is a pure, unit-tested function (`packages/secrets/src/topology.ts`); `--project` now sets the
  project-name *prefix*; `--dry-run` prints the full plan with no Doppler calls. Idempotent
  (`skipExisting`). This pairs with Doppler's native Railway integration (Common → all services, each
  service project → its Railway service); `railway:sync` remains the non-Doppler path. Setup-wiring
  (`init`/`kickoff`) and the Doppler-native `pull` merge land in follow-ups.
  **Adopt:** optional · automatic: no · risk: low — Only relevant if you use Doppler. Re-run
  `bun run doppler:bootstrap` to create the per-service projects; move existing per-service vars out
  of the single project into the matching `<prefix>-<service>` project. Files:
  `packages/secrets/src/topology.ts`, `packages/secrets/src/commands/bootstrap-doppler.ts`.

- **Quality gates (e2e, type-check coverage, Node policy) now actually run.** <!-- changelog-id: quality-gates-enforced -->
  Root `test:e2e` delegated to `turbo run test:e2e`, but no package defined that script — so it
  was a silent no-op and CI never ran Playwright. `@repo/auth`, `@repo/db`, `@repo/types`, and
  `@repo/ui` had no `type-check` script, so `bun run type-check` silently skipped four foundational
  packages. The README required Node `>= 25.5.2` while `.nvmrc` and CI used `24`. Now: root
  `test:e2e` runs Playwright directly (dead turbo task removed); a Postgres-backed CI `e2e` job
  runs the specs (migrations + Playwright browser install); the four packages have `type-check`
  (which surfaced and fixed a missing DOM lib in `@repo/ui` and a declaration-portability error in
  `@repo/auth`); the Node policy is unified to `24` with an `engines.node` constraint.
  **Adopt:** recommended · automatic: no · risk: low — Point root `test:e2e` at `playwright test`;
  add a Postgres-backed e2e job to your CI; add `type-check` to every package missing it and fix
  what it surfaces; pick one Node version across README/`.nvmrc`/CI and add `engines.node`. Files:
  `package.json`, `turbo.json`, `.github/workflows/ci.yml`, `README.md`,
  `packages/{auth,db,types,ui}/package.json`, `packages/{ui,auth}/tsconfig.json`.

- **`init` rename is now complete, verifiable, and agent-drivable.** <!-- changelog-id: init-rename-complete -->
  The old wizard renamed via a hand-maintained list of exact strings, so it silently missed
  anything not enumerated: root `package.json` `--filter @repo/*` (broke `db:*`/`check:ci`/`secrets:*`),
  all `apps/*/railway.json` (broke Railway deploys), `*.css` `@import "@repo/ui/…"`, and new infra
  like `starter-minio`/`starter-redis`. The rename now lives in a tested `@repo/init` package as two
  data-driven substitutions (`@repo/`→scope; `starter[-_]<svc>`→name) over a curated fileset, so new
  packages/services are covered automatically. Adds `bun run init --verify` (reports residual
  references, non-zero exit) wired into CI as a **drift guard** so a future PR can't reopen the gap;
  `--dry-run` (preview every file, write nothing); non-interactive `--name/--scope/--systems/--secrets
  --yes` flags plus a **TTY guard** that fails with usage instead of hanging when an agent runs it; and
  `--repair` to re-apply idempotently. CLAUDE.md now sanctions `bun run init` as the expected one-time
  rename, exempt from the change-scope rules.
  **Adopt:** recommended · automatic: no · risk: low — Replace a hardcoded init rename with the
  `@repo/init` data-driven approach; add the `--verify` drift guard to CI; add `--dry-run`/flags/TTY
  guard so setup is agent-drivable. Files: `packages/init/**`, `scripts/init.ts`, `CLAUDE.md`.

- **init system selection now activates on kickoff; `bun run doctor` for the Rosetta trap.** <!-- changelog-id: init-system-selection -->
  The init wizard's "Enable optional systems" choice was recorded in `.initialized` but never acted
  on. `kickoff` now reads `.initialized` and unions the recorded systems into its service flags —
  `email`→Mailpit, `storage`→MinIO, `jobs`→Redis — so a selection made at init time activates with no
  flags (explicit kickoff flags still union). `analytics`/`flags`/`observability` map to PostHog,
  which has no local emulator, so kickoff prints a "set `POSTHOG_KEY` to activate" note — prepared,
  not active (Core fallback preserved). Adds `bun run doctor` (`scripts/doctor.ts` + a tested
  `archAdvisory` helper) that detects running under Rosetta (x64 Node on arm64 hardware) and warns
  not to wrap native-module commands (Vitest/Next/Playwright) in `doppler run`/`op run`; it runs as a
  non-fatal kickoff preflight, and `docs/errors.md` documents the trap.
  **Adopt:** optional · automatic: no · risk: low — Have kickoff read `.initialized` and union the
  selection into its service flags; add a `doctor` arch check + the errors.md gotcha. Files:
  `scripts/kickoff.sh`, `scripts/doctor.ts`, `packages/init/src/doctor.ts`, `package.json`,
  `docs/errors.md`.

- **README + docs reconciled with the shipped provider reality.** <!-- changelog-id: docs-reality-reconcile -->
  After the provider/init/CMS work (the entries above), the code was ahead of the docs. This brings
  them back in sync so the repo's *claims* match what it *does*. **If you detached before this, the
  same drift likely exists in your fork — here's the map of what changed and what to reconcile:**
  - **Observability is PostHog + the Sentry SDK, not GlitchTip.** Every GlitchTip reference is gone
    from the README/docs (it was never in the code). `@sentry/nextjs` captures exceptions and
    `posthog.sentryIntegration` forwards them to PostHog. Env: `NEXT_PUBLIC_SENTRY_DSN` (not
    `GLITCHTIP_DSN`); the `--observability` kickoff flag never existed and is removed from the docs.
  - **Jobs default to BullMQ/Redis** (`--jobs`); Cloudflare Queues are a [recipe](docs/recipes/cloudflare-queues.md).
  - **Local storage is MinIO** (`--minio`), real S3 round-trips; `--cloudflare` (Wrangler R2) stays.
  - **New env vars:** `SMTP_URL`, `S3_ENDPOINT`, `REDIS_URL`, `NEXT_PUBLIC_SENTRY_DSN`, `PAYLOAD_SECRET`,
    `PAYLOAD_PUBLIC_SERVER_URL`, `CMS_URL`. **New scripts/flags:** `bun run doctor`, `bun run init`
    (with `--dry-run`/`--verify`/non-interactive flags), `kickoff --minio`/`--jobs`.
  - **CMS is real** (Payload at `apps/cms`), not a placeholder.
  - Adds a single canonical **provider matrix** to the README, a retrospective
    [`docs/template-development/hardening-narrative.md`](docs/template-development/hardening-narrative.md), and drops the dangerous
    `deciduous sync` README example (it overwrites the committed graph export).
  **Adopt:** recommended · automatic: no · risk: none — Docs/changelog only, no code change. Walk your
  README and docs against the provider matrix above and swap any GlitchTip/Cloudflare-Queues-default/
  `--observability` references for the shipped reality. Files: `README.md`, `docs/hardening-narrative.md`,
  `docs/architecture.md`, `.claude/skills/init.md`, `golden-repo-standard.md`.

### Security

- **Auth config safety: trusted rate-limit IP, fail-loud trusted origins, and hard-gated dev OTP surfaces.** <!-- changelog-id: auth-config-safety -->
  Three hardening fixes from the auth review. **(S2) Rate-limit IP keying was spoofable.** The
  feedback example keyed anonymous limits on the *leftmost* `x-forwarded-for` value — client-supplied
  and trivially rotated to bypass the limit. Now uses the **rightmost** hop (the one the platform
  proxy adds), with the single-proxy assumption documented. **(S3) `AUTH_TRUSTED_ORIGINS` now fails
  loud in production.** `resolveTrustedOrigins` throws a clear startup error instead of silently
  falling back to `localhost` (which breaks real auth / weakens origin + redirect checks); the build
  phase is exempt so `next build` still works without it. **(S4) Dev OTP surfaces are hard-gated on
  `NODE_ENV`.** `/api/dev/latest-otp` and `/dev/emails` now require `NODE_ENV !== "production"` via a
  new `isDevInboxEnabled`, so a production misconfig of `DEV_STATUS_ENABLED` can't expose OTP codes
  (the harmless status page still honors the flag).
  **Adopt:** recommended · automatic: no · risk: low — Set `AUTH_TRUSTED_ORIGINS` in production before
  deploying. If you key rate limits by IP, take the trusted (rightmost) forwarded hop, not the
  leftmost. Gate any secret-exposing dev surface on `NODE_ENV`, not just a dev flag. Files:
  `packages/auth/src/redirect.ts`, `apps/web/src/app/feedback/actions.ts`,
  `apps/web/src/lib/dev-gate.ts`, `apps/web/src/app/api/dev/latest-otp/route.ts`,
  `apps/web/src/app/dev/emails/page.tsx`.

- **Admin authorization now covers route handlers and actions, admin has a real app shell, and the login round-trip is safe.** <!-- changelog-id: admin-auth-hardening -->
  Three gaps an adversarial review of the auth work surfaced. **(1) Route handlers and server actions
  weren't role-gated.** `requireAdmin()` lived only in the admin root layout, but Next.js layouts
  don't run for `app/api/*/route.ts` or server actions, and the edge proxy only checks cookie
  *presence* — so any signed-in non-admin could reach an admin API route or action. Adds
  `getAdminSession()` (non-redirecting) in `@repo/auth/session` and an admin-local `lib/auth.ts`
  (`requireAdminPage()` + `getAdminSession()`), and a reference `app/users/` section where the page,
  the route handler (`api/users` → 403), and the action (`users/actions.ts`, role re-validated) are
  each guarded. **(2) No admin structure.** Admin was a single stub page; it now has an app shell
  (sidebar + `admin-nav` component + header with sign-out) so features hang off a real nav instead of
  being scattered. **(3) One-way login redirect → open-redirect-safe round-trip.** Admin sends
  unauthenticated users to the main app's `/login?callbackURL=<admin URL>`; the login form returns
  them there. New `safeRedirect` (`@repo/auth/redirect`) validates the target against the
  trusted-origin allowlist (shared with Better Auth's `trustedOrigins`) so it can't bounce off-origin.
  Docs: `docs/auth.md` + `CLAUDE.md` now state "a layout guards renders, not route handlers/actions."
  **Adopt:** recommended · automatic: no · risk: medium — If you have an admin or any second app,
  guard every route handler and server action with `getAdminSession()`/`getSession()` (not just the
  layout), and route any post-login `callbackURL` through `safeRedirect`. Files:
  `packages/auth/src/{redirect.ts,session.ts,server.ts}`, `apps/admin/src/**`,
  `apps/web/src/app/login/{page.tsx,login-form.tsx}`.

- **Email verification is enforced, with OTP as the primary sign-in method and a local dev email inbox.** <!-- changelog-id: otp-signin-email-verification -->
  Sign-up previously created an immediately-usable account with no email verification, and sign-in
  was password-only. Auth now enables Better Auth's `emailOTP` plugin: `requireEmailVerification`
  is on, verification happens via a 6-digit OTP (`sendVerificationOnSignUp` +
  `overrideDefaultEmailVerification`), and passwordless OTP sign-in (`signIn.emailOtp`) is offered.
  OTP codes are stored **hashed** (`storeOTP: "hashed"`). The login page leads with OTP or password
  based on the `otp-signin` feature flag (`@repo/flags`, static default `true`) — presentation only;
  verification enforcement is not flag-gated. OTP mail routes through `@repo/email`
  (`sendVerificationOTP` → `sendOtpEmail`, new `OtpEmail` template) on a small `ManagedRuntime` in
  `@repo/auth`; in Core mode there's no transport, so email resolves to the new `DevInboxEmailLive`,
  which logs **and** persists to a new `DevEmail` table. A hard-gated (`NODE_ENV !== "production"`)
  `/dev/emails` inbox page and `GET /api/dev/latest-otp` surface codes locally (the latter powers
  e2e). Login/register refactored: login is a Server Component reading the flag → client `LoginForm`
  (OTP two-step + password fallback); register collects name+email+password then an OTP verify step.
  **Adopt:** recommended · automatic: no · risk: medium — Adopting requires a DB migration
  (`DevEmail`) and wiring `@repo/auth` → `@repo/email`. Apply the `emailOTP` server config and the
  `emailOTPClient` plugin, add the `otp-signin` flag, and gate any dev email surface to non-prod.
  If you already customized the login/register pages, port the OTP two-step + verify flows by hand.
  Files: `packages/auth/src/{server.ts,client.ts,email.ts}`, `packages/email/src/{index.ts,dev-inbox.ts,templates/otp.tsx}`,
  `packages/flags/src/{service.ts,static.ts}`, `packages/db/prisma/schema.prisma`,
  `apps/web/src/app/{login/*,register/page.tsx,dev/emails/page.tsx,api/dev/latest-otp/route.ts}`,
  `apps/web/src/lib/{flags.ts,dev-gate.ts}`.

- **Rate limiting: a reusable `@repo/ratelimit` standard, plus native limits on the auth endpoints.** <!-- changelog-id: ratelimit-standard -->
  Nothing was rate-limited. Adds a repo standard: `@repo/ratelimit` — a reject-based (429) Effect
  service (`RateLimit.consume(key, { limit, window })` → `RateLimitError`) with a pure
  `evaluateFixedWindow` core, a `MemoryRateLimitLive` layer (Ref + Clock, Core-mode default) and a
  `PrismaRateLimitLive` layer; `RateLimitLive` picks Postgres in production (shared across instances)
  and in-memory in dev. We deliberately did **not** build on Effect's built-in `RateLimiter` because
  it throttles by *delaying* over-limit calls (right for outbound-API politeness) rather than
  *rejecting* them — wrong for inbound abuse protection. Better Auth's native `rateLimit` guards its
  own `/api/auth/*` routes (`window`/`max` + `customRules` on sign-in / email-otp / sign-up), storage
  database in prod / memory in dev. One shared `RateLimit` Prisma model (`key`, `count`,
  `lastRequest`) backs both. `RateLimitLive` is wired into `AppRuntime`; the canonical feedback slice
  is the worked example (consume keyed by user id, else client IP, before persisting).
  **Adopt:** recommended · automatic: no · risk: medium — Adopting needs the `RateLimit` migration
  and `@repo/ratelimit` in your runtime layer. Add Better Auth's `rateLimit` config, call
  `RateLimit.consume` at your abuse-prone server actions/routes, and key by user-or-IP. If you run
  multiple instances, ensure production resolves to `PrismaRateLimitLive` / Better Auth
  `storage: "database"`. Files: `packages/ratelimit/**`, `packages/db/prisma/schema.prisma`,
  `packages/auth/src/server.ts`, `apps/web/src/lib/runtime.ts`,
  `apps/web/src/app/feedback/{feedback.ts,actions.ts}`.

- **Admin app is now guarded, and the browser auth client no longer falls back to localhost.** <!-- changelog-id: auth-cluster -->
  `apps/admin` was described as an internal dashboard but its routes were fully public. It now
  requires a session: an edge `proxy.ts` cookie fast-path plus a root-layout `requireSession()`
  check redirect unauthenticated users to the main app's login (`BETTER_AUTH_URL`). The shared
  server helpers `getSession()` and `requireSession()` moved to `@repo/auth/session` (web reuses
  them; `next` is now a declared peer dep). The browser auth client dropped its
  `http://localhost:3000` fallback — it uses `NEXT_PUBLIC_BETTER_AUTH_URL` or the browser's own
  origin, so a production build can't ship auth calls to localhost; the var is now URL-validated.
  An e2e spec proves unauthenticated admin redirects to login.
  **Adopt:** recommended · automatic: no · risk: medium — If you have an admin (or any second) app
  sharing auth, guard it the same way (edge proxy + layout `requireSession`), move session helpers
  into `@repo/auth/session`, and remove any localhost fallback in your browser auth client. Review
  your cookie domain / trusted origins for cross-subdomain setups. Files:
  `packages/auth/src/{session.ts,client.ts}`, `apps/admin/src/{proxy.ts,app/layout.tsx}`,
  `apps/web/src/lib/auth-server.ts`, `apps/web/src/app/dashboard/layout.tsx`.
