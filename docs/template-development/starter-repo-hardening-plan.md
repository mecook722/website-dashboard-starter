# Starter Repo Hardening Plan

> **Archived template-development record.** This is the original plan that drove the hardening work;
> the items below have since shipped. Read it as history — see
> [`hardening-narrative.md`](hardening-narrative.md) for what actually landed. Not needed to build a
> product *on* the template.

This document captures the architecture review findings and the recommended changes to make the starter repo better match its stated promise:

> The app works without the ecosystem. The ecosystem enhances the app, not holds it hostage.

The repo has the right overall direction: a clone-and-detach Bun/Turbo monorepo, owned auth on Postgres, Prisma-managed schema, independent apps, centralized env metadata, and optional vendor integrations behind service boundaries. The main work is not to add more architecture. The work is to tighten the contract between what is advertised, what is proven, and what is explicitly a scaffold or recipe.

## North Star

The starter should optimize for:

- A boringly reliable core path.
- Honest optional modules.
- Setup that works from a fresh clone.
- Clear escalation paths when a project outgrows the default.
- AI-friendly conventions that are hard to accidentally break.

The default experience should be:

1. `bun run init`
2. Select project name and optional systems.
3. `bun run kickoff`
4. `bun run dev`
5. Register, login, view dashboard, logout.

Everything beyond that should either work end-to-end or be marked as a recipe/alpha extension.

## Deciduous Review

The Deciduous graph confirms the broad architecture was intentional:

- Core mode runs with only Postgres and three core env vars.
- Integrations are additive.
- Vendor integrations use Effect service/layer boundaries.
- Every integration should have a noop or local fallback.
- Secrets and Railway env management were later given a more rigorous option/decision/outcome chain.

However, the graph does not currently record the more nuanced Effect tradeoff:

> Bun/Next own application execution. Effect is used at integration boundaries for typed services, layers, fallbacks, and worker jobs. Ordinary app code stays conventional Next.js unless a feature benefits from Effect's composition, typed errors, retries, concurrency, or resource lifecycle.

That decision should be added to Deciduous and reflected in docs. It explains why `Effect` is present but not the central runtime for every route.

## Recommended Priority Order

### P0: Make Core Mode Impossible To Misconfigure Accidentally

Core mode is the repo's main promise. It needs to be boring.

Current issue:

- `.env.example` includes non-empty placeholder values like `changeme-posthog_key`, `changeme-resend_api_key`, and R2 placeholders.
- Provider factories treat any non-empty env var as enabled.
- Manual setup can accidentally enable fake integrations even when the user only intended Core mode.

Recommended changes:

- Leave optional integration values blank in `.env.example`.
- Make provider factories ignore or reject `changeme-*` placeholders.
- Add a Core mode smoke test that runs with only:
  - `DATABASE_URL`
  - `BETTER_AUTH_SECRET`
  - `BETTER_AUTH_URL`
  - `NEXT_PUBLIC_BETTER_AUTH_URL` if retained as client-required.
- Add a validation warning when optional env values look like generated placeholders.

Acceptance check:

- Fresh `.env` with only core values can build, run, register, login, view dashboard, and logout.

### P0: Fix Local Integrated Mode Or Downgrade It To Recipes

The README advertises local integrated services, but some are not wired end-to-end.

Current issues:

- `kickoff --email` writes `RESEND_API_KEY=local-mailpit` and `MAILPIT_SMTP`, but the email package never reads `MAILPIT_SMTP`.
- Setting `RESEND_API_KEY=local-mailpit` activates `ResendEmailLive`, which will try to use the Resend SDK.
- `kickoff --cloudflare` writes local Wrangler R2/queue values, but `R2StorageLive` targets Cloudflare's real R2 endpoint.
- `wrangler.toml` declares queue bindings, but there is no Cloudflare Worker consumer entrypoint.

Recommended changes:

- Either implement the local paths fully, or mark them as recipes.
- For email, choose one:
  - Add `SmtpEmailLive` for Mailpit and select it via `MAILPIT_SMTP` or `EMAIL_PROVIDER=smtp`.
  - Keep local email as `ConsoleEmailLive` and remove claims that Mailpit receives messages.
- For storage, choose one:
  - Add local Wrangler-compatible R2 endpoint support.
  - Keep `LocalStorageLive` as the local path and document Wrangler as a later recipe.
- For queues, remove Cloudflare Queues from the default path unless a real consumer exists.

Acceptance check:

- `bun run kickoff --email` sends a test email to Mailpit, or docs say it only logs to console.
- `bun run kickoff --cloudflare` proves upload/download against local storage, or docs say it is a recipe.

### P0: Split Scheduled Jobs From Queued Jobs

Scheduled jobs and background queues are different capabilities. The current repo mixes Railway Cron and Cloudflare Queue concepts.

Recommended default:

- Keep Railway Cron as the default scheduled-work path.
- Use it for weekly digests, cleanup, syncs, rollups, and idempotent periodic tasks.
- Do not require Redis, BullMQ, or Cloudflare Queues for Core mode.

Recommended optional escalation:

- Add a real queue provider only when needed.
- Prefer one of these paths:
  - Postgres-backed queue if preserving the "Postgres only" dependency story matters most.
  - BullMQ + Redis if the app needs high-throughput async work, retries/backoff, delayed jobs, concurrency controls, progress, or dead-letter handling.
  - Cloudflare Queues only if a Cloudflare Worker consumer is part of the shipped architecture.

Recommended `JobsLive` behavior:

- `InlineJobsLive` when no queue env exists.
- `PostgresJobsLive` or `BullMqJobsLive` when configured.
- Avoid advertising Cloudflare Queues unless producers and consumers both exist.

Acceptance check:

- A scheduled weekly job can run once locally and on Railway Cron.
- If queue mode is enabled, an enqueued job is actually consumed by a worker.

### P1: Formalize Effect's Role

Effect is a good fit for provider boundaries, typed errors, tests, and worker job composition. It should not be implied to be the app runtime unless the app actually uses it that way.

Recommended changes:

- Add a Deciduous decision clarifying the role of Effect.
- Update architecture docs:
  - Bun and Next own app execution.
  - Effect owns integration boundaries and selected worker programs.
  - Routes/components can stay conventional.
- Rename or reposition `AppRuntime` if it remains unused by app code.
- Add one provider runtime smoke test if `AppRuntime` stays.

Acceptance check:

- Docs and code agree on whether Effect is a boundary pattern or central app runtime.

### P1: Align Observability Implementation With The Promise

Current issue:

- Docs advertise GlitchTip and `GLITCHTIP_DSN`.
- Implementation uses PostHog observability via `POSTHOG_KEY`.
- `kickoff --observability` is documented but not implemented.

Recommended choices:

- Option A: Implement GlitchTip/Sentry-compatible observability:
  - Add `GLITCHTIP_DSN` to config.
  - Add a GlitchTip/Sentry provider.
  - Keep console fallback.
- Option B: Rename the feature to PostHog observability:
  - Remove GlitchTip claims.
  - Update env docs.
  - Remove `--observability` unless it does something real.

Recommendation:

- Choose Option A only if error tracking is a first-class promise.
- Otherwise choose Option B and keep the repo smaller.

Acceptance check:

- The documented observability env var activates the documented implementation.

### P1: Make Admin And CMS Honest

Current issue:

- `admin` is described as an internal admin app, but the route is public.
- Deployment docs discuss cross-subdomain auth, but the admin app has no guard.
- `cms` is described as Payload CMS, but it is only a placeholder.

Recommended changes:

- For `admin`, choose one:
  - Add a basic auth guard using the shared auth package.
  - Clearly mark the app as an unprotected placeholder.
- For `cms`, choose one:
  - Install and wire minimal Payload.
  - Rename docs to "CMS placeholder" or "Payload-ready app".

Acceptance check:

- Unauthenticated users cannot access `admin` if it is called internal.
- Payload boots if the README calls it a Payload CMS app.

### P1: Fix Browser Auth Configuration

Current issue:

- Browser auth client falls back to `http://localhost:3000`.
- In production, missing `NEXT_PUBLIC_BETTER_AUTH_URL` can make auth calls target localhost.

Recommended changes:

- Make `NEXT_PUBLIC_BETTER_AUTH_URL` required for web/admin deploys, or derive it safely from request/runtime origin.
- Avoid a production localhost fallback.
- Include it in required production env docs if retained.

Acceptance check:

- Production build cannot silently ship browser auth calls to localhost.

### P1: Make The Quality Gates Match The README

Current issue:

- E2E tests exist, but root `bun run test:e2e` delegates to Turbo and no workspace package owns a `test:e2e` script.
- CI does not run Playwright.
- Some packages lack direct `type-check` scripts.
- README requires Node `>=25.5.2`, but `.nvmrc` pins Node `24`.

Recommended changes:

- Make root `test:e2e` run Playwright directly, or add an e2e workspace package.
- Decide whether CI should run e2e smoke tests.
- Add missing `type-check` scripts to shared packages or explain why app builds cover them.
- Align README, `.nvmrc`, CI, and `package.json` around one Node version policy.

Acceptance check:

- `bun run type-check`, `bun run test`, `bun run test:e2e`, and `bun run build` do what the README says.

### P2: Treat Railway Sync As Alpha Until Live-Verified

Current issue:

- Railway GraphQL client says the schema is inferred and not live-verified.
- Default sync has no value source, so it cannot populate shared variables by itself.
- The graph already records these limitations.

Recommended changes:

- Mark Railway sync as alpha until a live Railway round trip is verified.
- Add a "dry run only" mode as the default documented path.
- Add a real value source before advertising `--apply` as end-to-end.
- Prefer CLI-backed operations where possible.

Acceptance check:

- A test project can dry-run and apply expected variables with read-back verification.

### P2: Make `init` Actually Select Systems

Current issue:

- `init` asks which systems to enable, but the repo still carries all packages and docs as if everything is enabled.

Recommended changes:

- Decide whether `init` is:
  - A renaming/config wizard only.
  - A real system-selection wizard.
- If it is a real selection wizard:
  - Generate `.env` only for selected systems.
  - Generate a local project manifest of enabled systems.
  - Make the dev status page read that manifest.
  - Optionally move unselected systems to docs/recipes.

Acceptance check:

- Selecting "core only" results in no fake enabled integrations and no confusing setup status.

## Acceptance Matrix

| Promise | Required proof |
|---|---|
| Core mode works with Postgres only | Fresh clone can register, login, dashboard, logout with only core env |
| Optional integrations degrade safely | No optional env vars set, app still builds and runs |
| Email local mode works | `kickoff --email` results in a visible test email, or docs say console only |
| Storage local mode works | Upload/download succeeds without real R2 |
| Scheduled jobs work | Railway Cron entrypoint runs locally and exits correctly |
| Queue jobs work, if advertised | Enqueue leads to actual consumer execution |
| Admin is internal | Unauthenticated users cannot access admin |
| CMS is included | Payload boots, or docs call it a placeholder |
| Observability works | Documented env var activates documented provider |
| Railway sync is supported | Dry-run and apply verified against a live project |
| E2E tests are advertised | `bun run test:e2e` actually runs Playwright |

## What Else To Explore

These are not immediate fixes, but they are worth deciding before the repo grows further.

### 1. Postgres-backed queue vs BullMQ + Redis

For the default starter, a Postgres-backed queue may fit better than Redis because it preserves the "Postgres only" mental model.

Explore:

- `pg-boss`
- Graphile Worker
- A minimal custom jobs table
- BullMQ + Redis as an optional high-throughput provider

Decision criteria:

- Does the starter need user-triggered async work by default?
- Is Redis acceptable as a baseline dependency?
- Do projects need retries/backoff/progress on day one?

Likely recommendation:

- Railway Cron by default.
- Optional Postgres queue for "still core-ish" async work.
- Optional BullMQ + Redis for heavier applications.

### 2. Provider recipes instead of provider packages

Some integrations may be better as recipes until proven.

Candidates:

- GlitchTip
- Cloudflare Queues
- Payload CMS
- Railway sync apply mode
- Cloudflare local R2 via Wrangler

Decision criteria:

- Does it pass the acceptance matrix?
- Does it increase setup burden for most projects?
- Does it confuse Core mode?

### 3. Dev status page as source of truth

The dev status page should not infer too much from raw env values alone.

Explore:

- Read validated `AppConfig`.
- Read an `enabledSystems` manifest created by `init`.
- Detect placeholder values and mark them invalid.

### 4. Production readiness language

The README currently reads as stronger than parts of the implementation.

Explore replacing broad claims with:

- "Production-oriented"
- "Production-ready core"
- "Optional integration recipes"
- "Alpha: Railway sync apply mode"

The goal is not to undersell the repo. The goal is to make users trust it because claims are precise.

### 5. Decision graph hygiene

The first 25 architecture nodes are useful, but they are mostly assertion-style decisions. Later nodes are stronger because they include options, confidence, tradeoffs, known limitations, and outcomes.

Recommended Deciduous additions:

- Effect as provider boundary, not primary app runtime.
- Cron default vs queue escalation.
- Core mode acceptance matrix.
- Recipes vs shipped integrations.
- Admin/CMS scaffold status.

## Suggested End State

The repo should present itself as:

- Core app:
  - Next.js web app
  - Better Auth
  - Prisma/Postgres
  - Shared UI/copy/config
  - Railway Cron for scheduled jobs
- Optional, proven integrations:
  - Email if Mailpit/Resend both work
  - Storage if local/R2 both work
  - Analytics if consent and provider wiring are verified
- Recipes or alpha modules:
  - Cloudflare Queues
  - BullMQ + Redis
  - GlitchTip
  - Payload CMS
  - Railway sync apply mode until live-verified

This keeps the architecture pragmatic: small reliable core, clear extension paths, and no hidden dependencies in the default path.
