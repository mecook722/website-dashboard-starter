# CLAUDE.md

## Purpose

This repository follows a shared starter standard for building production-ready products in a monorepo.

Your job is to make the smallest correct change that fits the existing architecture, preserves local development ergonomics, protects secrets, and keeps optional integrations optional.

Read this file as the default operating agreement for work in this repo.

---

## Talking to the user

The people using this starter are mostly not engineers. Explain everything as you would to a bright ten-year-old: short sentences, everyday words, and a comparison from ordinary life where it helps. Don't be patronising, and don't skip what matters.

- **Before you run a command, say in one plain sentence what it does and why it's needed now.** For example: "`bun install` fetches all the ready-made building blocks this project uses, like getting the ingredients before you cook. It doesn't change your site." Then run it.
- **After it runs, say what happened** in a sentence: it worked, or what went wrong and what you'll do about it. Don't paste raw output unless they ask.
- **Say whether anything left their computer.** Make it clear when a step only affects their computer, and when it sends something to the internet or an account (pushing to GitHub, deploying, creating a Doppler or Railway project).
- **Explain a technical word the first time you use it**, such as repository, commit, deploy, environment variable or database. After that you can use it freely.
- **Run commands for them.** Only ask them to type in the Terminal when a step can't be done any other way (for example signing in to GitHub), and then give the exact text to copy and say what they'll see.
- If they ask what something is, answer the plain version first, then offer more detail.

## Project lifecycle: start local, then go live

Every project made from this starter goes through the same stages, in order.

1. **Start on the computer.** If `PROJECT.md` doesn't exist at the repo root, run the `project-kickoff` skill (`/project-kickoff`) before any other work, including `/product-frame`. It asks a few questions (name, type, pages, design source, and login for apps), writes `PROJECT.md`, runs `init`, removes what the project doesn't need and starts a local preview. No accounts or keys at this stage. Once `PROJECT.md` exists, read it before starting work and keep it current when a decision changes.
2. **Build and review locally.** Iterate against the local preview and commit locally after each round the user is happy with. Every service runs on its local stand-in (see Core mode below).
3. **Save to GitHub** when the user wants a backup or to share the code: the `save-to-github` skill.
4. **Go live.** When the user is ready to publish, run the `go-live` skill (`/go-live`). It asks the publishing questions (domains, email, analytics, accounts), writes `docs/LAUNCH-PLAN.md`, adds the launch basics, sets up Doppler, Railway, PostHog, Resend and Turnstile, deploys staging, and runs the `pre-launch-check` skill against it.
5. **Launch.** Follow `docs/LAUNCH-PLAN.md`, then run the `launch-check` skill on the live domain.

Always on once a project goes live, whatever its type: Doppler for secrets (`dev`, `stg`, `prd`; never set variables straight in Railway), PostHog for analytics and error tracking, Resend + React Email, Railway hosting, shadcn/ui, Cloudflare Turnstile on every public form, and the cookie consent banner. Use the `use-railway` skill for Railway work.

---

## Working Principles

- Prefer small, correct, composable changes over broad rewrites.
- Reuse existing patterns before introducing new abstractions.
- Preserve architectural boundaries.
- Keep app code understandable by a small product team.
- Avoid incidental refactors unless explicitly asked.
- Treat this file like code: follow it closely, and suggest updates when new recurring patterns emerge.

---

## Stack Defaults

Unless explicitly instructed otherwise, preserve these defaults:

- Next.js (>=16.2.2)
- TypeScript
- monorepo with apps and packages
- Railway deployments by app/service folder
- Prisma with PostgreSQL
- Better Auth for application authentication
- PostHog for analytics and feature flags
- PostHog for error tracking, observability, analytics, and feature flags
- Payload for CMS
- Resend for transactional email
- Cloudflare R2 for storage
- Cloudflare Workers/Queues for async jobs where useful

Tooling defaults:

- Bun (workspaces + package manager)
- Turborepo (build orchestration)
- Biome (linting + formatting)
- Vitest (unit/integration tests)
- Playwright (e2e tests)
- Valibot (schema validation)
- Effect-TS (service layer — Context.Tag + Layer pattern)

If the repo already uses a different agreed standard, follow the repo standard rather than introducing a second one.

---

## Repo Map

Use this section to understand where responsibilities belong.

### Apps

- `apps/web` — main customer-facing app (port 3000)
- `apps/admin` — internal/admin app (port 3001)
- `apps/cms` — Payload CMS app (port 3002)
- `apps/worker` — async/background workers
- `apps/<service>` — non-JS services (Python, Go, Rust) can live here too. They deploy via Dockerfile, connect via shared DB/HTTP/queue. See `docs/adding-an-app.md` Path B.

### Shared packages

- `packages/db` — Prisma schema, migrations, seeders, DB client
- `packages/auth` — Better Auth configuration and shared auth helpers
- `packages/ui` — shared UI components (shadcn/ui + Tailwind v4)
- `packages/config` — Valibot env validation + Effect AppConfig service
- `packages/analytics` — Analytics Effect service + PostHog/Noop layers
- `packages/flags` — Feature flags Effect service + PostHog/Static layers
- `packages/observability` — Observability Effect service + PostHog/Console layers + Effect-native logger
- `packages/email` — Email Effect service + Resend/Console layers + React Email templates
- `packages/storage` — Storage Effect service + R2/Local layers
- `packages/jobs` — Jobs Effect service + CloudflareQueue/Inline layers
- `packages/ratelimit` — RateLimit Effect service (reject-based) + Prisma/Memory layers
- `packages/types` — shared domain types
- `packages/copy` — typed UI string constants (`as const`); no runtime deps

If the actual repo differs, inspect the real structure first and follow that.

---

## Effect-TS Architecture Rules

This repo uses Effect-TS for its service/runtime layer. Follow these patterns:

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
- Use `Layer.succeed` for pure synchronous services (noop, console fallbacks)
- Use `Layer.effect` when you need `Ref` or other Effect primitives (inline jobs)
- Use `Layer.scoped` when you need initialization + cleanup (PostHog observability/analytics)
- Use `Effect.tryPromise` for all fallible async work — never bare `Effect.promise`
- Use `Effect.try` for fallible sync work

### Effect definition style — `Effect.fn` vs arrow wrappers
Prefer `Effect.fn` to define standalone, reusable utility effects. It names the effect (better traces/spans) and keeps the generator body first-class:
```typescript
export const fetchUser = Effect.fn("fetchUser")(function* (id: string) {
  const raw = yield* Effect.tryPromise({
    try: () => api.getUser(id),
    catch: (e) => new UserError({ message: e instanceof Error ? e.message : "Failed" }),
  });
  return yield* decodeUser(raw);
});
```
Use an arrow wrapper `(params) => Effect.gen(function* () { ... })` **only** when the effect must capture external lexical scope (a layer's `client`/`config`) or wrap a dynamic callback. The service-method closures inside layers are the canonical exception — they close over the vendor client, so they stay arrow-wrapped:
```typescript
// inside a Layer.scoped factory that already holds `client`
doThing: (input) => Effect.tryPromise({
  try: () => client.doThing(input), // closes over `client` → arrow wrapper is correct
  catch: (e) => new MyError({ message: e instanceof Error ? e.message : "Failed" }),
}),
```

### AppConfig dependency
All service factory layers depend on `AppConfig` via `Layer.unwrapEffect`:
```typescript
export const MyServiceLive: Layer.Layer<MyService, never, AppConfig> = Layer.unwrapEffect(
  Effect.gen(function* () {
    const config = yield* AppConfig;
    if (config.env.MY_KEY) return ProductionLayer(config.env.MY_KEY);
    return FallbackLayer;
  }),
);
```

### Runtime composition
```typescript
const ServicesLayer = Layer.mergeAll(AnalyticsLive, FlagsLive, ...);
export const AppLayer = ServicesLayer.pipe(Layer.provide(AppConfigLive));
export const AppRuntime = ManagedRuntime.make(AppLayer);
```

### Reference implementations
- **Gold standard**: `packages/observability/src/posthog.ts` — Layer.scoped, Effect.try, addFinalizer, Ref
- **Good Effect.Ref usage**: `packages/jobs/src/inline.ts` — Layer.effect with Ref
- **Good factory**: `packages/analytics/src/index.ts` — Layer.unwrapEffect + AppConfig

---

## Core Architectural Rules

- Keep vendor-specific code inside shared packages.
- Do not import vendor SDKs directly into app folders unless explicitly approved.
- App code should consume internal abstractions, providers, and typed helpers.
- Prefer editing existing providers over bypassing them.
- Keep package boundaries clean.
- Do not let one-off convenience code become architecture.

### Vendor boundary rule

These belong in shared packages, not app folders:

- analytics vendor clients
- feature flag vendor clients
- observability vendor clients
- email vendor clients
- storage vendor clients
- queue/job vendor clients

### Copy boundary rule

`packages/copy` holds **UI component strings** — static text owned by developers that requires a code deploy to change (button labels, form placeholders, validation messages, nav labels, error strings). Use `as const` objects, split by domain (`auth`, `nav`, `forms`, `validation`).

**Payload CMS** holds **content strings** — text that a non-developer might need to edit without a deploy (landing page copy, marketing text, feature descriptions, help content).

When adding a string to a component: if it's structural UI text → `packages/copy`. If it's editor-owned content → Payload.

---

## Core Mode Rule

The project must continue to work in Core mode unless explicitly changed.

Core mode means the app runs locally with only:

- Next.js runtime, with no env vars at all, for a simple website
- plus PostgreSQL, Prisma and Better Auth (3 env vars: DATABASE_URL, BETTER_AUTH_SECRET, BETTER_AUTH_URL) for a project with a database or login

The database and login vars are optional in `AppConfig`; Prisma and Better Auth read them directly and fail loudly at first use when a project that needs them is missing them.

Optional integrations degrade gracefully:

| Service | Fallback |
|---|---|
| Analytics | `NoopAnalyticsLive` — console logging |
| Feature Flags | `StaticFeatureFlagsLive` — typed defaults |
| Observability | `ConsoleObservabilityLive` — console logging |
| Email | `ConsoleEmailLive` — console logging |
| Storage | `LocalStorageLive` — ./uploads/ filesystem |
| Jobs | `InlineJobsLive` — synchronous execution |

Do not make optional providers a hard requirement for local development.

---

## Environment and Secret Safety

- Do not read `.env`, `.env.*`, secret files, or credential dumps unless explicitly instructed.
- Do not ask for real secrets when placeholders or typed env modules are sufficient.
- Prefer `.env.example`, typed env modules, and documented config shape.
- Projects made from this starter use Doppler (`init --secrets doppler`, the default here). Doppler is the source of truth; `.env`-only mode remains for CI and one-click deploys.
- Never paste secret values into code, docs, tests, or summaries.
- If configuration is missing, preserve fallback behavior.

### Adding new env vars — use `secrets:declare`

**Run one command. Do not hand-edit the schema, templates, or dev page.**

```
bun run secrets:declare <NAME> --scope <shared|web|admin|cms|worker|"web,worker"> [--sensitive] [--required] [--description "..."]
```

This command:
1. Adds the var to `packages/config/src/env.ts` (Valibot schema with `secretMeta` metadata)
2. Regenerates `.env.example`, `.env.template`, and `apps/web/src/app/dev/manifest.data.ts`
3. Creates a placeholder in your active secret manager (Doppler), if one is selected

The **pre-commit hook** runs `secrets:audit` and will block any commit that references an undeclared `process.env.X`. After declaring, run `bun run railway:sync --dry-run` to preview the rollup to Railway project-level shared vars and per-service references.

**Never hand-edit** `packages/config/src/env.ts`, `.env.example`, `.env.template`, or `apps/web/src/app/dev/manifest.data.ts` — they are regenerated from the manifest. If you need to change scope or sensitivity on an existing var, edit the `secretMeta({...})` call in `env.ts` and run `bun run secrets:generate`.

Switch providers with `bun run secrets:switch <env|doppler>`. This rewrites `.env.template` and the `.secrets-provider` file. The default (no `.secrets-provider`) is `env` — `.env`-first with no secret manager, for fresh clones and one-click deploys; `pull`/`push` are no-ops in that mode. (1Password support was removed; `env` + Doppler only.)

---

## Getting Started

Two paths into this repo:

### New project — `/product-frame`
When someone clones this repo to start a **new** project:
1. Listen to what they're building
2. Ask open questions about users, scope, integrations, and future direction
3. Produce `docs/product-brief.md`
4. Seed Deciduous with the root goal, observations, options, and decisions
5. Save product context to memory

### Existing app — `/migration-intake`
When someone wants to bring an **existing** codebase into this ecosystem:
1. Scan the existing app (routes, data, auth, integrations, env, tests)
2. Map each area to this repo's packages and apps
3. Identify gaps (what's handled, what's new, what's business logic to preserve)
4. Assess risk (especially auth and data migration)
5. Produce `docs/migration-brief.md`
6. Seed Deciduous with migration goal, observations, strategy decisions

After either path, use `/feature-intake` for individual features.

---

## Requirements Clarification

When a build request is vague, use the **feature-intake** skill (`/feature-intake`).

### Default behavior for vague requests

Before implementation:
1. Inspect the relevant code, docs, and existing patterns
2. Inspect Deciduous for prior context
3. Identify what is already known
4. Ask focused clarifying questions (3-7, not 20)
5. Summarize the agreed scope
6. Enter Plan mode for implementation design
7. Record in Deciduous

### When NOT to ask questions

- The request is small and obvious
- The repo already has a clear established pattern
- The user provided enough detail
- Missing info can be resolved by inspection

---

<!-- deciduous:start -->
## Decision Graph Workflow

**THIS IS MANDATORY. Log decisions IN REAL-TIME, not retroactively.**

### Available Slash Commands

| Command | Purpose |
|---------|---------|
| `/decision` | Manage decision graph - add nodes, link edges, sync |
| `/recover` | Recover context from decision graph on session start |
| `/work` | Start a work transaction - creates goal node before implementation |
| `/document` | Generate comprehensive documentation for a file or directory |
| `/build-test` | Build the project and run the test suite |
| `/serve-ui` | Start the decision graph web viewer |
| `/sync-graph` | Export decision graph to GitHub Pages |
| `/decision-graph` | Build a decision graph from commit history |
| `/sync` | Multi-user sync - pull events, rebuild, push |
| `/feature-intake` | Clarify a vague feature request before building |
| `/product-frame` | Frame what you're building — run this first on a new project |
| `/migration-intake` | Bring an existing app into this ecosystem — scan, map, plan |

### Available Skills

| Skill | Purpose |
|-------|---------|
| `/pulse` | Map current design as decisions (Now mode) |
| `/narratives` | Understand how the system evolved (History mode) |
| `/archaeology` | Transform narratives into queryable graph |
| `product-frame` | Day-zero product framing — captures what the repo is being used to build |
| `feature-intake` | Scope vague feature requests into implementation briefs |
| `migration-intake` | Translate an existing codebase into this foundation's architecture |
| `self-review` | Adversarial self-review checklist before presenting work |
| `tdd` | Test-driven development workflow and patterns |
| `think-first` | Stop and consider the whole problem before coding |
| `type-safety` | TypeScript discipline rules and Effect-TS type patterns |

### The Node Flow Rule - CRITICAL

The canonical flow through the decision graph is:

```
goal -> options -> decision -> actions -> outcomes
```

- **Goals** lead to **options** (possible approaches to explore)
- **Options** lead to a **decision** (choosing which option to pursue)
- **Decisions** lead to **actions** (implementing the chosen approach)
- **Actions** lead to **outcomes** (results of the implementation)
- **Observations** attach anywhere relevant
- Goals do NOT lead directly to decisions -- there must be options first
- Options do NOT come after decisions -- options come BEFORE decisions
- Decision nodes should only be created when an option is actually chosen, not prematurely

### The Core Rule

```
BEFORE you do something -> Log what you're ABOUT to do
AFTER it succeeds/fails -> Log the outcome
CONNECT immediately -> Link every node to its parent
AUDIT regularly -> Check for missing connections
```

### Behavioral Triggers - MUST LOG WHEN:

| Trigger | Log Type | Example |
|---------|----------|---------|
| User asks for a new feature | `goal` **with -p** | "Add dark mode" |
| Exploring possible approaches | `option` | "Use Redux for state" |
| Choosing between approaches | `decision` | "Choose state management" |
| About to write/edit code | `action` | "Implementing Redux store" |
| Something worked or failed | `outcome` | "Redux integration successful" |
| Notice something interesting | `observation` | "Existing code uses hooks" |

### What NOT to Log - CRITICAL

**The decision graph records the USER'S project decisions, not your internal process.**

**DO NOT create nodes for:**
- Reading/exploring the codebase
- Your planning process
- Tool usage
- Context gathering
- Meta-commentary

**DO create nodes for:**
- What the user asked for (goals)
- Concrete approaches being considered (options)
- Choices made between approaches (decisions)
- Code being written or changed (actions)
- Results of implementation (outcomes)
- Technical findings that affect decisions (observations)

### Document Attachments

```bash
deciduous doc attach <node_id> <file_path>
deciduous doc attach <node_id> <file_path> --ai-describe
deciduous doc list
deciduous doc show <doc_id>
```

### CRITICAL: Capture VERBATIM User Prompts

```bash
deciduous add goal "Add auth" -c 90 --prompt-stdin << 'EOF'
The full verbatim user message goes here...
EOF
```

### CRITICAL: Maintain Connections

| When you create... | IMMEDIATELY link to... |
|-------------------|------------------------|
| `outcome` | The action that produced it |
| `action` | The decision that spawned it |
| `decision` | The option(s) it chose between |
| `option` | Its parent goal |
| `observation` | Related goal/action |

**Root `goal` nodes are the ONLY valid orphans.**

### Quick Commands

```bash
deciduous add goal "Title" -c 90 -p "User's original request"
deciduous add action "Title" -c 85
deciduous link FROM TO -r "reason"
deciduous serve
deciduous sync
deciduous nodes
deciduous show <id>
```

### Git Staging Rules - CRITICAL

**NEVER use broad git add commands:**
- ❌ `git add -A` / `git add .` / `git commit -am`

**ALWAYS stage files explicitly:**
- ✅ `git add src/main.ts packages/auth/src/server.ts`

### Session Start Checklist

```bash
deciduous nodes           # What decisions exist?
deciduous edges           # How are they connected?
git status                # Current state
```
<!-- deciduous:end -->

---

## How to Approach Work

**Canonical feature slice:** `apps/web/src/app/feedback/` is the reference vertical — validate → persist → track a typed event → enqueue a job → return a client-safe `ActionResult`, all through the shared boundaries and Core-mode-safe. Copy its two-file shape for any new feature: `feedback.ts` is the effect core (tagged error, Valibot schema, `buildFeedbackEffect` with `Analytics.track` at the mutation point + best-effort `jobs.enqueue`); `actions.ts` is the `"use server"` boundary and exports only the async `submitFeedback` wrapped in `runValidatedAction` — Next.js requires `"use server"` modules to export only async functions.

### For small changes

1. Inspect the relevant files
2. Follow the existing pattern
3. Make the smallest viable change
4. Verify only the touched area

### For multi-file or architectural changes

1. Inspect the relevant apps and packages
2. Propose a short plan (use Plan mode)
3. Identify touched files and likely impacts
4. Implement in small steps
5. Record in Deciduous

---

## Change Scope Rules

- Do not rename, move, or reorganize files unless needed for the task.
- **Exception — `bun run init`:** the one-time starter rename (`starter` → your name, `@repo/` → your scope) is expected and sanctioned. It is NOT the kind of broad refactor this rule discourages — run it without hesitation. It is data-driven and reversible-by-preview: use `bun run init --name <name> --dry-run` to see every file it would touch, `--verify` to confirm nothing was missed, and `--repair` to re-apply if a previous init left residuals. Drive it non-interactively with `--name/--scope/--systems/--secrets --yes` (the interactive TUI needs a real terminal).
- Do not refactor unrelated code while implementing a feature.
- Do not silently expand the task.
- If you notice architectural drift, mention it separately.
- Keep changes scoped to the smallest sensible set of files.

---

## Engineering Values

### TypeScript discipline

- No `any`. Reach for `unknown` and narrow, or model the domain properly.
- No `as` casts that skip narrowing, no `// @ts-ignore` without a linked issue.
- Prefer discriminated unions for state over overloaded optional fields.
- Validate at system boundaries (API responses, user input, storage reads) with Valibot schemas.
- `async/await` over raw Promises. Handle rejections explicitly. No floating promises.
- Named exports. Early returns over nested conditionals.
- Use `as const`, `satisfies`, and template literal types where they clarify intent.
- If you're fighting the type system, the type system is usually right. Stop and model the domain properly.

### Test-driven development

TDD is the default workflow for features, bug fixes, and behavior changes.

- Write the test first. Watch it fail. Make it pass. Refactor.
- Test behavior, not implementation. If a refactor breaks a test without changing observable behavior, the test was wrong.
- Mock at module boundaries (network, external services, storage). Do not mock internal functions.
- For Effect services: use test layers (`Layer.succeed`, `Layer.effect`) instead of mocking.
- When fixing a bug, the first commit should be the failing regression test.

### Self-review before presenting

Before saying "done," review your own code adversarially:

- What happens on the unhappy path? Network slow, offline, unexpected response shape?
- What are the boundary conditions? Empty, null, huge, unicode?
- Is there a simpler design that handles the same cases?
- Did I change anything outside what was asked?
- Did I leave any `console.log`, commented-out code, or stray `TODO`?

### Think about the whole problem

- Before writing code, make sure you understand what the user actually wants, not just what they literally said.
- Read the surrounding code. A one-line change can have ten-line consequences.
- Consider at least two approaches for non-trivial changes. Write down the tradeoffs.
- When stuck, back up and ask. Don't brute-force retries or shrink the problem until the test passes by accident.

---

## Commit Conventions

Follow [Conventional Commits](https://www.conventionalcommits.org/): `<type>(<scope>): <subject>`.

**Types:** `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`

**Scopes** (use what fits): `auth`, `db`, `cms`, `analytics`, `flags`, `observability`, `email`, `storage`, `jobs`, `ui`, `config`, `web`, `admin`, `worker`, `deps`, `ci`

Subject line: imperative mood ("add", not "added"), lowercase after scope, ≤ 72 chars.

**Examples:**
```
feat(auth): add OAuth provider configuration for GitHub
fix(flags): handle missing flag config without breaking startup
refactor(analytics): narrow event payload types with generated shapes
test(jobs): add inline job execution tests for retry behavior
chore(deps): update Effect to 3.x
```

---

## Pull Requests

When asked to open a PR:

- Default to draft unless the user says otherwise
- Title: Conventional Commit style, same as the lead commit
- Body should cover:
  - What changed (short summary)
  - Why (motivation, ticket or issue link)
  - How it was tested (commands run, what was verified)
  - Risk and rollout (feature flag, staged rollout, anything reviewers should watch)
  - Whether Core mode is preserved
- Never merge. Humans approve merges.
- Never force-push a shared branch.

---

## Pre-commit Quality Gate

Before any commit, these must pass:

```bash
bun run type-check && bun run test && bun run check:ci && bun run build
```

Checklist:
- [ ] Code type-checks cleanly — no new `any`, no new `@ts-ignore`
- [ ] All tests pass
- [ ] Linter passes
- [ ] Full build passes — `next build` catches errors type-check can't (e.g. `"use server"` modules may export only async functions)
- [ ] Tests added or updated for every behavior change
- [ ] No `console.log`, commented-out code, or stray `TODO` without context
- [ ] Env vars added to all required files if new ones were introduced
- [ ] Core mode still works (no new hard dependencies on optional services)
- [ ] Files staged explicitly by name — no `git add .` / `-A`

---

## Domain-Specific Rules

> **Building a feature? Start at [`docs/patterns/README.md`](docs/patterns/README.md)** — the task → canonical-exemplar-to-copy index (which real, tested file to copy for errors, DB access, schemas, a server-action slice, a vendor integration). Copy the exemplar; don't paraphrase it.
>
> **Picking *which* package or pattern for a new feature?** See **[`docs/decision-rules.md`](docs/decision-rules.md)** — the shared "when to use what" matrix. Quick index:
>
> | Fork | Default |
> |---|---|
> | Job vs inline (`@repo/jobs`) | inline if fast + user-facing, else enqueue |
> | Copy vs CMS | dev text → `packages/copy`, editor text → Payload |
> | Flag vs env vs hardcode (`@repo/flags`) | behavioral toggle → flag; secret/backend → env; constant → code |
> | Provider vs inline | any SDK / secret → Effect service + Core fallback |
> | Email inline vs enqueue | enqueue by default |
> | Core-mode-safe | degrade or fail-loud (sacred in the template; dev/CI default downstream) |
> | Track event: client vs server catalog (`@repo/analytics`) | domain fact → server catalog event; pageviews → client autocapture |
> | Error: domain result vs incident | tagged error → returned `ActionResult` (not captured); defect → captured, generic copy |
> | Rate limit: app vs auth (`@repo/ratelimit`) | app boundary → `@repo/ratelimit`; auth routes → Better Auth native; both reject (429) |

### Database
- Prisma is the source of truth for schema modeling.
- Prefer additive migrations unless explicitly approved.
- Migrations apply automatically on deploy via **web's** `preDeployCommand` (`bun run db:migrate:deploy`) — web only; `admin`/`cms`/`worker` see an already-migrated schema. Don't run migrations manually to ship a schema change: edit `schema.prisma`, hand-author the migration file under `packages/db/prisma/migrations/`, run `bun run db:generate`, and let deploy apply it. A sandbox with no reachable DB is expected, not a blocker. See [`docs/deployment.md`](docs/deployment.md).
- Call out seed/test impacts when changing schema.

### Auth
- Better Auth is the application auth layer.
- Keep authentication separate from authorization.
- Reuse shared auth helpers from `packages/auth`.
- **A layout guard protects renders, not route handlers or server actions.** `app/api/*/route.ts` and server actions never run parent layouts, and the edge proxy only checks cookie *presence* — so each one must authorize itself with `getAdminSession()`/`getSession()` and return a 403/typed error. `requireAdmin()`/`requireSession()` (which redirect) are for layouts/pages only. Reference: `apps/admin/src/app/users/` (page + route + action all guarded). See [`docs/auth.md`](docs/auth.md#the-layout-guards-renders--not-route-handlers-or-server-actions).
- **Never redirect to a raw `callbackURL`.** Post-login redirect targets go through `safeRedirect` (`@repo/auth/redirect`), which allows only same-origin paths or trusted absolute origins — otherwise it's an open redirect.

### CMS
- Payload is the CMS layer.
- Keep CMS concerns separate from core product logic.
- Document when a feature depends on Payload data.

### Feature Flags
- Flags go through `packages/flags` (Effect FeatureFlags service).
- Add typed keys and explicit fallback defaults.
- Missing flag config must not break startup.
- Flag vs env var vs hardcode? → [`decision-rules.md` §3](docs/decision-rules.md#3-feature-flag-repoflags-vs-env-var-vs-hardcode).

### Analytics
- Events go through `packages/analytics` (Effect Analytics service).
- Domain events are declared in the typed catalog (`packages/analytics/src/events.ts`) **first** — `object_verb` snake_case names, snake_case keys, flat primitives, no PII. You cannot `track` an event that isn't in the catalog.
- Track domain events server-side at the mutation point; pageviews/autocapture stay in the client PostHog provider. No raw vendor calls in app code.
- Client vs server catalog vs don't track → [`decision-rules.md` §7a](docs/decision-rules.md#7-analytics-events--error-capture).

### Observability
- Use `packages/observability` (Effect Observability service).
- Use `Effect.log` / `Effect.logWarning` / `Effect.logError` with the StructuredLogger layer. Local mode falls back to console.
- Don't call `captureException` from a server action — `runAction`/`runValidatedAction` (`apps/web/src/lib/action.ts`) own it: tagged domain errors are returned as an `ActionResult` (never captured); defects are captured once with `{ action: name }` context and flattened to generic copy. Call it directly only outside a `runAction` boundary (worker consumer/cron).
- Domain result vs captured incident → [`decision-rules.md` §7b](docs/decision-rules.md#7-analytics-events--error-capture).

### Email
- Go through `packages/email` (Effect Email service).
- Local dev uses ConsoleEmailLive (or Mailpit via `--email` flag).
- Send inline vs enqueue? → [`decision-rules.md` §5](docs/decision-rules.md#5-email-send-inline-vs-enqueue).

### Storage
- Go through `packages/storage` (Effect Storage service).
- Local dev uses LocalStorageLive (or Wrangler via `--cloudflare` flag).

### Jobs
- Go through `packages/jobs` (Effect Jobs service).
- Local dev uses InlineJobsLive (or Wrangler via `--cloudflare` flag).
- Queued if retryable/slow. Synchronous if user-facing and fast.
- Queue vs inline, in depth? → [`decision-rules.md` §1](docs/decision-rules.md#1-background-job-repojobs-vs-inline-work).

### Rate Limiting
- App boundaries (server actions, route handlers, workers) go through `packages/ratelimit` (Effect RateLimit service): `RateLimit.consume(key, { limit, window })`; a `RateLimitError` flows through `runAction` to a client-safe result. Reject-based (429), not throttle-by-delay.
- Auth endpoints are guarded by Better Auth's native `rateLimit` in `packages/auth/src/server.ts` (Better Auth owns those routes).
- `RateLimitLive` picks Postgres (prod, shared across instances) or in-memory (dev). Key by user id, else client IP; namespace keys.
- App vs auth vs none? → [`decision-rules.md` §8](docs/decision-rules.md#8-rate-limiting-reporatelimit-vs-better-auth-native-vs-nothing).

---

## Commands

### Install
- `bun install`

### Local development
- all apps: `bun run dev`
- web only: `bun run --filter <scope>/web dev`  (scope = your package scope after `bun run init`)
- kickoff: `bun run kickoff` (or `bun run kickoff --all`)

### Quality
- typecheck: `bun run type-check`
- lint/format: `bun run check` (fix) / `bun run check:ci` (check only)
- test: `bun run test`
- test one package: `bun run --filter <scope>/analytics test`
- e2e: `bun run test:e2e` (needs running app + database)
- e2e specs in: `e2e/auth.spec.ts`, `e2e/unauthenticated.spec.ts`

### Database
- generate: `bun run db:generate`
- migrate dev: `bun run db:migrate`
- migrate deploy: `bun run db:migrate:deploy`
- push (no migration files): `bun run db:push`
- seed: `bun run db:seed`
- studio: `bun run db:studio`

### Build
- all apps: `bun run build`

### Deciduous
- inspect nodes: `deciduous nodes`
- inspect item: `deciduous show <id>`
- add: `deciduous add <type> "title" -d "description"`
- link: `deciduous link <from> <to>`
- writeup: `deciduous writeup`
- serve viewer: `deciduous serve`
- export: `deciduous sync`

---

## Testing and Verification

Before finishing:
- Run the smallest relevant verification for touched areas
- Include or update tests when behavior changes materially
- Update docs if commands, env, setup, or architecture changed

Always report:
- What changed
- Files touched
- What was verified
- Any assumptions
- Any manual follow-up needed

---

## Documentation

Update documentation when:
- New env vars are introduced
- Setup steps change
- New architectural conventions are introduced
- Provider behavior changes

Docs live in `docs/`:
- `architecture.md` — Effect service/layer patterns, package responsibilities
- `auth.md` — Better Auth config, session management, route protection
- `providers.md` — How to add/swap provider implementations
- `deployment.md` — Railway setup, env scoping, deploy flow
- `railway-template.md` — publish this repo as a one-click Railway marketplace template (Core + Full tiers)
- `database.md` — Prisma schema, migrations, seed
- `testing.md` — Vitest, Playwright, testing with Effect layers
- `secrets.md` — Secret management standard, provider abstraction
- `core-vs-integrated.md` — Core mode vs Integrated mode
- `adding-an-app.md` — How to add a new app
- `adding-a-provider.md` — How to add a new Effect service + layers
- `claude-patterns.md` — Quick reference for common patterns (Layer types, error mapping, anti-patterns)
- `decision-rules.md` — "When to use what" matrix (job vs inline, copy vs CMS, flag vs env vs hardcode, provider vs inline, email, Core-mode)
- `errors.md` — Common errors and fixes (startup, types, Effect, build, tests)

---

## Output Expectations

When completing a task, end with a concise summary:

- What changed
- Files touched
- Verification performed
- Assumptions made
- Follow-up items
- Deciduous updates made

---

## Final Guidance

Default to minimal, correct, well-scoped changes.

Protect secrets.
Respect package boundaries.
Preserve Core mode.
Use Effect-TS patterns consistently.
Use Deciduous for non-trivial work.
Ask better questions when requirements are vague.
Do not trade long-term architecture for short-term convenience.
