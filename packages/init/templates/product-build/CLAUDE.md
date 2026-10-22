# CLAUDE.md

## What this is

You are building **starter-repo** — a product on top of the [ai_starter_repo](https://github.com/dpcleitao/ai_starter_repo) foundation. This file is the operating agreement for building features here.

Your job: make the smallest correct change that fits the existing architecture, preserves local development ergonomics, protects secrets, and keeps optional integrations optional.

> The foundation's own development docs (how the starter itself was built and hardened) are archived under [`docs/template-development/`](docs/template-development/). You rarely need them — this file plus [`docs/decision-rules.md`](docs/decision-rules.md) is the day-to-day agreement.

---

## Project lifecycle: kickoff, pre-launch, launch

Every project made from this starter goes through the same three gates. They are not optional.

1. **Kickoff.** If `PROJECT.md` doesn't exist at the repo root, run the `project-kickoff` skill (`/project-kickoff`) before any other work, including `/product-frame`. It asks the setup questions (type, data, login, CMS, payments, design source, email, uploads, jobs, domains, accounts), writes `PROJECT.md` and `docs/LAUNCH-PLAN.md` from `docs/templates/`, runs `init`, and removes what the project doesn't need. Once `PROJECT.md` exists, read it before starting work and keep it current when a decision changes.
2. **Pre-launch.** Before staging is signed off, run the `pre-launch-check` skill against staging.
3. **Launch.** Follow `docs/LAUNCH-PLAN.md`, then run the `launch-check` skill on the live domain.

Always on, whatever the project type: Doppler for secrets (`dev`, `stg`, `prd`; never set variables straight in Railway), PostHog for analytics and error tracking, Resend + React Email, Railway hosting, shadcn/ui, Cloudflare Turnstile on every public form, and the cookie consent banner. Use the `use-railway` skill for Railway work.

---

## Working Principles

- Prefer small, correct, composable changes over broad rewrites.
- Reuse existing patterns before introducing new abstractions.
- Preserve architectural boundaries (the vendor/copy boundaries below).
- Keep app code understandable by a small product team.
- Avoid incidental refactors unless explicitly asked.
- Treat this file like code: follow it closely, and suggest updates when new recurring patterns emerge.

---

## Decision Rules — when to use what

**Building a feature? Start at [`docs/patterns/README.md`](docs/patterns/README.md)** — the task → canonical-exemplar-to-copy index (the real, tested file to copy for errors, DB access, schemas, a server-action slice, a vendor integration). Copy the exemplar; don't paraphrase it.

**Before building a feature, consult [`docs/decision-rules.md`](docs/decision-rules.md).** It is the single source of truth for the forks you hit mid-feature:

| Fork | Default |
|---|---|
| Job vs inline (`@repo/jobs`) | inline if fast + user-facing, else enqueue |
| Copy vs CMS | dev text → `packages/copy`, editor text → Payload |
| Flag vs env vs hardcode (`@repo/flags`) | behavioral toggle → flag; secret/backend → env; constant → code |
| Provider vs inline | any SDK / secret → Effect service + Core fallback |
| Email inline vs enqueue | enqueue by default |
| Core-mode-safe | degrade or fail-loud (see Core Mode below) |
| Track event: client vs server catalog (`@repo/analytics`) | domain fact → server catalog event; pageviews → client autocapture |
| Error: domain result vs incident | tagged error → returned `ActionResult` (not captured); defect → captured, generic copy |

When a choice isn't obvious, prefer the cheaper option and call it out in your summary.

**Canonical feature slice:** `apps/web/src/app/feedback/` is the reference vertical — validate → persist → track a typed event → enqueue a job → return a client-safe `ActionResult`, all through the shared boundaries and Core-mode-safe. Copy its two-file shape for any new feature: `feedback.ts` is the effect core (tagged error, schema, effect builder); `actions.ts` is the `"use server"` boundary and exports only the async server action — Next.js requires `"use server"` modules to export only async functions.

---

## Stack

This is what the foundation gives you. Preserve these unless you deliberately change them:

- Next.js (>=16.2.2), TypeScript, monorepo (apps + packages)
- Prisma + PostgreSQL · Better Auth · Payload CMS
- PostHog (analytics, feature flags, observability/error tracking)
- Resend email · Cloudflare R2 storage · BullMQ/Redis jobs
- Railway deployment by app/service folder

Tooling: Bun (workspaces + package manager) · Turborepo · Biome (lint/format) · Vitest · Playwright · Valibot (validation) · Effect-TS (service layer).

---

## Repo Map

### Apps

- `apps/web` — main customer-facing app (port 3000)
- `apps/admin` — internal/admin app (port 3001)
- `apps/cms` — Payload CMS app (port 3002)
- `apps/worker` — async/background workers
- `apps/<service>` — non-JS services (Python, Go, Rust) deploy via Dockerfile; connect via shared DB/HTTP/queue. See `docs/adding-an-app.md`.

### Shared packages

- `packages/db` — Prisma schema, migrations, seeders, DB client
- `packages/auth` — Better Auth config + shared auth helpers
- `packages/ui` — shared UI components (shadcn/ui + Tailwind v4)
- `packages/config` — Valibot env validation + Effect AppConfig service
- `packages/analytics` · `packages/flags` · `packages/observability` — PostHog-backed Effect services (+ Noop/Static/Console fallbacks)
- `packages/email` — Email Effect service + Resend/SMTP/Console layers + React Email templates
- `packages/storage` — Storage Effect service + R2/S3/Local layers
- `packages/jobs` — Jobs Effect service + BullMQ/Inline layers
- `packages/secrets` — secret-manager abstraction + `secrets:*` CLI
- `packages/types` — shared domain types
- `packages/copy` — typed UI string constants (`as const`); no runtime deps

If the actual repo differs, inspect the real structure and follow that.

---

## Effect-TS Architecture Rules

The service/runtime layer is Effect-TS. Follow these patterns.

### Service definition
```typescript
class MyService extends Context.Tag("MyService")<MyService, {
  readonly doThing: (input: string) => Effect.Effect<Result, MyError>
}>() {}
```

### Error types
```typescript
class MyError extends Data.TaggedError("MyError")<{ message: string }> {}
```

### Layer implementations
- `Layer.succeed` for pure synchronous services (noop, console fallbacks)
- `Layer.effect` when you need `Ref` or other Effect primitives (inline jobs)
- `Layer.scoped` when you need initialization + cleanup (PostHog observability/analytics)
- `Effect.tryPromise` for all fallible async work — never bare `Effect.promise`
- `Effect.try` for fallible sync work

### Effect definition style — `Effect.fn` vs arrow wrappers
Define standalone, reusable utility effects with `Effect.fn` (it names the effect for tracing/spans and keeps the generator first-class):
```typescript
export const fetchUser = Effect.fn("fetchUser")(function* (id: string) {
  const raw = yield* Effect.tryPromise({ try: () => api.getUser(id), catch: (e) => new UserError({ message: String(e) }) });
  return yield* decodeUser(raw);
});
```
Reach for an arrow wrapper `(params) => Effect.gen(...)` **only** when the effect must capture external lexical scope (a layer's `client`/`config`) or wrap a dynamic callback — e.g. the service-method closures inside layers, which close over the vendor client.

### AppConfig dependency
Factory layers depend on `AppConfig` via `Layer.unwrapEffect`, choosing the production or fallback layer by env presence:
```typescript
export const MyServiceLive: Layer.Layer<MyService, never, AppConfig> = Layer.unwrapEffect(
  Effect.gen(function* () {
    const config = yield* AppConfig;
    if (config.env.MY_KEY) return ProductionLayer(config.env.MY_KEY);
    return FallbackLayer;
  }),
);
```

### Reference implementations
- **Gold standard**: `packages/observability/src/posthog.ts` — Layer.scoped, Effect.try, addFinalizer, Ref
- **Good Ref usage**: `packages/jobs/src/inline.ts` — Layer.effect with Ref
- **Good factory**: `packages/analytics/src/index.ts` — Layer.unwrapEffect + AppConfig

See `docs/architecture.md` for the full pattern and `docs/adding-a-provider.md` to add a new service.

---

## Core Architectural Rules

- Keep vendor-specific code inside shared packages.
- Do not import vendor SDKs directly into app folders.
- App code consumes internal abstractions, providers, and typed helpers.
- Prefer editing existing providers over bypassing them.
- Don't let one-off convenience code become architecture.

### Vendor boundary rule

These belong in shared packages, not app folders: analytics, feature-flag, observability, email, storage, and queue/job vendor clients.

### Copy boundary rule

`packages/copy` holds **UI component strings** — developer-owned text that needs a code deploy to change (button labels, placeholders, validation messages, nav labels, errors). `as const`, split by domain.

**Payload CMS** holds **content strings** — text a non-developer edits without a deploy (landing copy, marketing text, feature descriptions, help content).

Structural UI text → `packages/copy`. Editor-owned content → Payload. (Detail in `docs/decision-rules.md` §2.)

---

## Core Mode

The app must keep running in **Core mode**: locally with only Next.js + PostgreSQL + Prisma + Better Auth (3 env vars: `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`). Optional integrations degrade gracefully:

| Service | Fallback |
|---|---|
| Analytics | `NoopAnalyticsLive` |
| Feature Flags | `StaticFeatureFlagsLive` (typed defaults) |
| Observability | `ConsoleObservabilityLive` |
| Email | `ConsoleEmailLive` |
| Storage | `LocalStorageLive` (`./uploads/`) |
| Jobs | `InlineJobsLive` (synchronous) |

**For your product, Core mode is a dev / CI / onboarding ergonomic** — keep it for as long as it's cheap (clone-and-run, fast CI, no need to stand up every backend). The invariant that always holds: a service either **degrades gracefully** or **fails loudly at startup with a clear message** — never a hard dependency that fails mysteriously at runtime.

You *may* consciously promote a provider from optional-with-fallback to a hard dependency once it's genuinely core to your product (a photo app *is* its storage) — just fail loud at boot when its config is missing. Note that `InlineJobsLive` and `LocalStorageLive` are dev / single-instance only; production at scale runs jobs on Redis/BullMQ and storage on R2. See `docs/decision-rules.md` §6 and `docs/core-vs-integrated.md`.

---

## Environment and Secret Safety

- Do not read `.env`, `.env.*`, or secret files unless explicitly instructed.
- Prefer `.env.example`, typed env modules, and documented config shape. Never paste secret values into code, docs, tests, or summaries.
- Secrets live in Doppler (configs `dev`, `stg`, `prd`), synced to Railway by Doppler's integration. Doppler is the source of truth: never set a variable straight in Railway or commit one to `.env`.
- If configuration is missing, preserve fallback behavior.

### Adding new env vars — use `secrets:declare`

**Run one command. Do not hand-edit the schema, templates, or dev page.**

```
bun run secrets:declare <NAME> --scope <shared|web|admin|cms|worker|"web,worker"> [--sensitive] [--required] [--description "..."]
```

It adds the var to `packages/config/src/env.ts` (Valibot + `secretMeta`), regenerates `.env.example`/`.env.template`/the dev manifest, and creates a placeholder in your active secret manager. The **pre-commit hook** runs `secrets:audit` and blocks any commit referencing an undeclared `process.env.X`.

**Never hand-edit** `packages/config/src/env.ts`, `.env.example`, `.env.template`, or `apps/web/src/app/dev/manifest.data.ts` — they regenerate from the manifest. To change an existing var's scope/sensitivity, edit its `secretMeta({...})` and run `bun run secrets:generate`. See `docs/secrets.md`.

---

## Requirements Clarification

When a build request is vague, use the **feature-intake** skill (`/feature-intake`): inspect the relevant code and existing patterns, identify what's already known, ask 3–7 focused questions (not 20), summarize the agreed scope, then design in Plan mode.

**Don't ask** when the request is small and obvious, the repo has a clear established pattern, enough detail was given, or inspection resolves it.

---

## Engineering Values

### TypeScript discipline
- No `any`. Reach for `unknown` and narrow, or model the domain. No `as` casts that skip narrowing; no `@ts-ignore` without a linked issue.
- Discriminated unions for state over overloaded optional fields.
- Validate at system boundaries (API responses, user input, storage reads) with Valibot.
- `async/await` over raw Promises; handle rejections; no floating promises.
- Named exports; early returns. Use `as const`, `satisfies`, template literal types where they clarify intent.
- If you're fighting the type system, it's usually right — stop and model the domain.

### Test-driven development
- Default for features, bug fixes, behavior changes. Write the test first, watch it fail, make it pass, refactor.
- Test behavior, not implementation. Mock at module boundaries (network, external services, storage) — not internal functions.
- For Effect services, use test layers (`Layer.succeed`, `Layer.effect`) instead of mocking.
- When fixing a bug, the first commit is the failing regression test.

### Self-review before presenting
Before "done," review your own diff adversarially: unhappy paths (slow/offline/unexpected shape), boundary conditions (empty/null/huge/unicode), a simpler design, anything changed outside the ask, stray `console.log`/commented code/`TODO`.

### Think about the whole problem
Understand what's actually wanted, read the surrounding code, consider ≥2 approaches for non-trivial changes, and back up and ask when stuck rather than brute-forcing.

---

## Commit Conventions

[Conventional Commits](https://www.conventionalcommits.org/): `<type>(<scope>): <subject>`.

**Types:** `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`
**Scopes:** `auth`, `db`, `cms`, `analytics`, `flags`, `observability`, `email`, `storage`, `jobs`, `ui`, `config`, `web`, `admin`, `worker`, `deps`, `ci`

Imperative mood, lowercase after scope, ≤72 chars. Stage files explicitly by name — no `git add .` / `-A`.

---

## Pull Requests

- Default to draft unless told otherwise. Title in Conventional Commit style.
- Body covers: what changed, why, how it was tested, risk/rollout, and whether Core mode is preserved.
- Never merge (humans approve). Never force-push a shared branch.

---

## Pre-commit Quality Gate

Before any commit:

```bash
bun run type-check && bun run test && bun run check:ci && bun run build
```

- [ ] Type-checks clean — no new `any` / `@ts-ignore`
- [ ] Tests pass; added/updated for every behavior change
- [ ] Linter passes
- [ ] Full build passes — `next build` catches errors type-check can't (e.g. `"use server"` modules may export only async functions)
- [ ] No `console.log`, commented-out code, or stray `TODO`
- [ ] New env vars declared via `secrets:declare`
- [ ] Core mode still works (no new hard dependency on an optional service)
- [ ] Files staged explicitly by name

---

## Domain-Specific Rules

> Picking *which* package/pattern? → [`docs/decision-rules.md`](docs/decision-rules.md).

- **Database** — Prisma is the schema source of truth. Prefer additive migrations; call out seed/test impacts.
- **Auth** — Better Auth is the app auth layer. Keep authentication separate from authorization; reuse `packages/auth` helpers.
- **CMS** — Payload is the CMS layer. Keep CMS concerns separate from core product logic; document when a feature depends on Payload data.
- **Feature Flags** — through `packages/flags`; typed keys + explicit fallback defaults; missing config must not break startup. (Flag vs env vs hardcode → decision-rules §3.)
- **Analytics** — through `packages/analytics`. Declare domain events in the typed catalog (`packages/analytics/src/events.ts`) **first** — `object_verb` snake_case, snake_case keys, flat primitives, no PII; you can't `track` an undeclared event. Track domain events server-side at the mutation point; pageviews/autocapture stay client-side. No raw vendor calls in app code. (Client vs server → decision-rules §7a.)
- **Observability** — through `packages/observability`; use `Effect.log`/`logWarning`/`logError`; local falls back to console. Don't call `captureException` from a server action — `runAction`/`runValidatedAction` (`apps/web/src/lib/action.ts`) own it: tagged domain errors are returned as an `ActionResult` (never captured); defects are captured once with `{ action: name }` context and flattened to generic copy. (Domain result vs incident → decision-rules §7b.)
- **Email** — through `packages/email`; local dev uses ConsoleEmailLive (or Mailpit via `--email`). (Inline vs enqueue → decision-rules §5.)
- **Storage** — through `packages/storage`; local dev uses LocalStorageLive (or MinIO via `--minio`).
- **Jobs** — through `packages/jobs`; local dev uses InlineJobsLive (or BullMQ/Redis via `--jobs`). (Queue vs inline → decision-rules §1.)

---

## Commands

```bash
bun install                       # install
bun run dev                       # all apps
bun run --filter @repo/web dev    # web only
bun run kickoff                   # local services (--email/--minio/--jobs to add backends)

bun run type-check                # typecheck
bun run check / check:ci          # lint+format (fix / check-only)
bun run test                      # unit/integration
bun run test:e2e                  # Playwright (needs running app + DB)

bun run db:generate / db:migrate / db:seed / db:studio
bun run build                     # build all apps
bun run doctor                    # arch/Rosetta preflight
```

---

## Decision tracking (optional)

This foundation was built with **Deciduous** decision-graphs, and the slash commands (`/work`, `/decision`, `/recover`) plus the `.deciduous/` graph may still be present. **It's optional for your product** — adopt it if you want durable decision history, or ignore it. It is not required to build here.

---

## Documentation

Docs live in `docs/`:
- `decision-rules.md` — **when to use what** (start here for feature work)
- `architecture.md` — Effect service/layer patterns, package responsibilities
- `auth.md` · `database.md` · `providers.md` · `adding-a-provider.md` · `adding-an-app.md`
- `core-vs-integrated.md` — Core mode vs Integrated mode
- `secrets.md` — secret management + provider abstraction
- `deployment.md` — Railway setup
- `testing.md` — Vitest, Playwright, testing with Effect layers
- `claude-patterns.md` — common pattern quick-reference · `errors.md` — common errors + fixes
- `updating-from-starter.md` — adopting upstream foundation changes into this detached repo
- `template-development/` — archived: how the foundation itself was built

Update docs when env vars, setup, conventions, or provider behavior change.

---

## Final Guidance

Default to minimal, correct, well-scoped changes. Protect secrets. Respect package boundaries. Preserve Core mode. Use Effect-TS patterns consistently. Ask better questions when requirements are vague. Don't trade long-term architecture for short-term convenience.
