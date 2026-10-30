# Website & Dashboard Starter

Our starting point for every website, dashboard or app. It's built on [dpcleitao/ai_starter_repo](https://github.com/dpcleitao/ai_starter_repo) (MIT), with our own kickoff, pre-launch and launch process added.

## Start a new project

Projects start on your own computer, so you see every change in your browser straight away. GitHub and the hosting accounts come later, when it's ready to publish.

### Once per Mac

1. Install the **Claude desktop app** and sign in.
2. That's it. Claude installs the developer tools it needs (it asks first). If a project needs a database (a dashboard, app, or site with editable content), Claude will ask you to install **Docker Desktop** from docker.com.

### For each project

1. **Get the starter.** On this repo's GitHub page, click **Code → Download ZIP**. Unzip it, move the folder to where you keep projects, and rename it after the project (for example `client-website`).
2. **Open it in Claude.** In the Claude desktop app, start a new Code session and choose that folder.
3. **Say "start a new project"** (or type `/project-kickoff`). Claude asks a few questions: the name, what kind of project it is (simple website, website with editable content, dashboard or app, AI app), the pages, and the design. Most answers can be "default".
4. **Look at it.** Claude sets the project up, removes what it doesn't need, and gives you a link (http://localhost:3000) to open in your browser. It updates as Claude works.
5. **Build it together.** Ask for changes and review them in the browser. Claude saves a checkpoint after each round you're happy with.
6. **Save to GitHub** whenever you want a backup or to share the code: just say "save to GitHub". The first time, Claude will ask you to sign in to GitHub once.
7. **Go live.** When you're ready to publish, type `/go-live`. Claude asks about the domain, email, analytics and accounts, then sets up Doppler, Railway, PostHog, Resend and Cloudflare, puts a staging site up and runs `/pre-launch-check`. Never paste keys into the chat; Claude shows you where they go in Doppler.
8. **Launch.** Follow `docs/LAUNCH-PLAN.md`, then run `/launch-check` on the live domain.

Every session reads `PROJECT.md`, so nothing is set up twice. If you skip step 3, Claude runs the kickoff anyway: [`CLAUDE.md`](CLAUDE.md#project-lifecycle-start-local-then-go-live) tells it to start there whenever `PROJECT.md` is missing.

---

The rest of this README is the original starter's documentation.

---

# Starter Repo

A production Next.js monorepo that **runs on just Postgres** and grows into a real multi-vendor app. Clone it, point your AI at it, start shipping.

**The app works without the ecosystem. The ecosystem enhances the app — it doesn't hold it hostage.**

➡️ **[Start in 30 seconds](#start-in-30-seconds)** · [Point your AI at it](#point-your-ai-at-it) · [What you get](#what-you-get) · [Docs](#docs)

<!-- Railway template: build + publish per docs/railway-template.md, then add the per-tier "Deploy on Railway" button(s) here (and optionally a GitHub "Use this template" badge). -->

---

## Start in 30 seconds

You need [Bun](https://bun.sh), Node >= 24, and PostgreSQL — either a local install (kickoff uses it if it's running) or Docker (kickoff spins one up for you).

```bash
git clone --depth=1 https://github.com/dpcleitao/ai_starter_repo my-project
cd my-project
rm -rf .git && git init    # detach — this template isn't meant to track upstream
bun run init               # name your project: renames `starter`→your name, `@repo/`→your scope, picks systems + secret manager
bun run kickoff            # boots Postgres, writes .env, migrates, seeds, runs tests
bun run dev
```

**Run `bun run init` first** — it makes the template *yours* (project + package names, which integrations, which secret manager). `kickoff` then wires up Postgres and your `.env`. Skipping `init` leaves everything named `starter` / `@repo/`.

Visit **`http://localhost:3000`** — register, login, view the dashboard, log out. That's a full auth flow on nothing but Postgres.

Want real services locally? Add a flag: `bun run kickoff --email` (Mailpit), `--minio` (S3 storage), `--jobs` (Redis/BullMQ). Full list under [Local development](#local-development).

> First time here? Open `docs/welcome/index.html` in your browser for a visual overview, or jump to [What you get](#what-you-get).

## Point your AI at it

This repo is built to be driven by an AI coding assistant. After kickoff, open Claude Code in the project and **describe what you're building**:

```
/product-frame I'm building an internal time-tracking app for our team.
It connects to Linear and Raycast. Here's our current spreadsheet...
```

That produces a `docs/product-brief.md` and seeds the Deciduous decision graph with your product's foundation. From there, `/feature-intake` scopes each feature before you build it, and `/recover` reloads the full decision history at the start of every session.

New project or existing app:

```
New project:   clone → kickoff → /product-frame    → /feature-intake → build
Existing app:  clone → kickoff → /migration-intake → /feature-intake → build
```

You can also have an AI **build this concept from scratch** or **use this repo as the model** — the full copy-paste prompts are in [Build it with AI](#build-it-with-ai).

## What you get

Four apps and a set of shared packages, where every vendor is optional and degrades to a local fallback:

| Mode | What's needed | What works |
|---|---|---|
| **Core** | PostgreSQL + 3 env vars | Auth, pages, dashboard, the full app flow |
| **Integrated** | Add optional env vars | PostHog analytics + flags, Sentry-SDK error capture, Resend/SMTP email, R2/MinIO storage, BullMQ jobs, Payload CMS |

In Core mode every integration uses a noop/console fallback — nothing crashes, nothing is required. Flip a service on by setting its env var. The deeper tables ([provider matrix](#provider-matrix), [project structure](#project-structure)) are below.

---

## How it works

```mermaid
flowchart TD
    subgraph setup["Quick start"]
        direction LR
        S1["bun run init\nrename · pick systems · secret manager"] --> S2["bun run kickoff\nPostgres · .env · migrations"] --> S3["bun run dev"]
    end

    subgraph apps["Apps"]
        direction LR
        web["web\n:3000"]
        admin["admin\n:3001"]
        cms["cms\n:3002"]
        worker["worker"]
    end

    subgraph core["Core packages — always on, works with just PostgreSQL"]
        direction LR
        db["db\nPrisma + PostgreSQL"]
        auth["auth\nBetter Auth"]
        ui["ui\nshadcn/ui + Tailwind"]
        cfg["config\nValibot + AppConfig"]
        ty["types\nshared TS types"]
        cpy["copy\nUI strings"]
    end

    subgraph optional["Optional packages — Effect layers, each has a vendor and a graceful fallback"]
        direction LR
        an["analytics\nPostHog / Noop"]
        em["email\nResend · SMTP / Console"]
        st["storage\nR2 · MinIO / Local"]
        jb["jobs\nBullMQ·Redis / Inline"]
        ob["observability\nPostHog+Sentry SDK / Console"]
        fl["flags\nPostHog / Static"]
    end

    subgraph tooling["Ops tooling — CLIs invoked around kickoff/deploy"]
        direction LR
        sec["secrets\ndeclare · pull · push · audit"]
        rwy["railway\nsync · drift"]
    end

    setup --> apps
    apps --> core
    apps --> optional
    setup -.-> tooling
```

## Provider matrix

Each optional service activates when its env var(s) are present; otherwise it uses a graceful
fallback. The production vendor and the local-dev option are independent — set real vendor creds for
production, or use the kickoff flag for a local equivalent.

| Service | Package | Production layer | Core fallback | Enabling env | Local flag |
|---|---|---|---|---|---|
| Analytics | `@repo/analytics` | `PosthogAnalyticsLive` | `NoopAnalyticsLive` | `POSTHOG_KEY` | — |
| Feature flags | `@repo/flags` | `PosthogFeatureFlagsLive` | `StaticFeatureFlagsLive` | `POSTHOG_KEY` | — |
| Observability | `@repo/observability` | `PostHogObservabilityLive` + Sentry SDK capture | `ConsoleObservabilityLive` | `POSTHOG_KEY`, `NEXT_PUBLIC_SENTRY_DSN` | — |
| Email | `@repo/email` | `ResendEmailLive` / `SmtpEmailLive` | `ConsoleEmailLive` | `RESEND_API_KEY` / `SMTP_URL` | `--email` |
| Storage | `@repo/storage` | `R2StorageLive` / `S3StorageLive` (MinIO) | `LocalStorageLive` | `R2_*` / `S3_ENDPOINT` | `--minio` (`--cloudflare` for R2) |
| Jobs | `@repo/jobs` | `BullMQRedisJobsLive` (Cloudflare Queue: [recipe](docs/recipes/cloudflare-queues.md)) | `InlineJobsLive` | `REDIS_URL` / `CLOUDFLARE_QUEUE_*` | `--jobs` |
| CMS | `apps/cms` (Payload) | Payload admin + REST/GraphQL (`payload` schema) | optional — web degrades via `getCmsPage` | `PAYLOAD_SECRET`, `CMS_URL` | — |

## Project Structure

```
apps/
  web/        Main customer-facing Next.js app (port 3000)
  admin/      Internal admin app (port 3001)
  cms/        Payload CMS app (port 3002)
  worker/     Background job processor

packages/
  config/         Valibot env validation + Effect AppConfig service
  types/          Shared TypeScript types
  copy/           Centralized UI strings
  db/             Prisma schema, migrations, seed, client
  auth/           Better Auth server + client configuration
  ui/             shadcn/ui components (button, card, input, label, avatar, dropdown-menu)
  analytics/      PostHog analytics | Noop fallback
  flags/          PostHog feature flags | Static defaults fallback
  observability/  PostHog + Sentry SDK exception capture | Console fallback + structured logger
  email/          Resend · SMTP (Mailpit) | Console fallback + React Email templates
  storage/        Cloudflare R2 · MinIO (S3) | Local filesystem fallback
  jobs/           BullMQ/Redis + worker consumer | Inline execution fallback
  secrets/        CLI: declare / pull / push / audit — env-first (default) or Doppler
  railway/        CLI: sync env / detect drift against railway.project.json
```

## Local development

Add real services to the local stack with kickoff flags:

```bash
bun run kickoff --email         # Mailpit — local SMTP capture (SMTP :1025, inbox :8025)
bun run kickoff --minio         # MinIO — local S3-compatible storage (API :9000, console :9001)
bun run kickoff --jobs          # Redis — local BullMQ jobs queue (:6379)
bun run kickoff --cloudflare    # Wrangler — local R2 + Queues (alternative to --minio/--jobs)
bun run kickoff --all           # --email + --cloudflare
bun run kickoff --secrets=doppler    # Pull secrets from Doppler
bun run kickoff -h              # All options
```

Observability has no flag: it falls back to console locally and lights up when `POSTHOG_KEY`
(and optionally `NEXT_PUBLIC_SENTRY_DSN` for the Sentry SDK) are set. `bun run doctor` checks your
toolchain (e.g. the Rosetta/`doppler run` trap that breaks native modules).

Prefer to set things up by hand?

```bash
bun install
cp .env.example .env
# Edit .env with your DATABASE_URL, BETTER_AUTH_SECRET, BETTER_AUTH_URL
bun run db:generate
bun run db:migrate
bun run dev
```

**Dev status page:** visit `http://localhost:3000/dev` to see which services are active, which are using fallbacks, and what env vars each one needs.

## Environment Variables

### Required (Core)

| Variable | Description |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string |
| `BETTER_AUTH_SECRET` | Session signing secret (32+ chars) |
| `BETTER_AUTH_URL` | Auth callback base URL |

### Optional (Integrated)

| Variable | Service |
|---|---|
| `POSTHOG_KEY` / `NEXT_PUBLIC_POSTHOG_KEY` | PostHog analytics, flags, observability |
| `POSTHOG_HOST` / `NEXT_PUBLIC_POSTHOG_HOST` | PostHog host |
| `NEXT_PUBLIC_SENTRY_DSN` | Sentry SDK exception capture (also forwarded to PostHog) |
| `RESEND_API_KEY` / `SMTP_URL` | Resend email / SMTP (e.g. Mailpit) |
| `EMAIL_FROM` | Default sender address |
| `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME` | Cloudflare R2 storage |
| `R2_PUBLIC_URL` | Public URL for the storage bucket |
| `S3_ENDPOINT` | S3-compatible endpoint for local MinIO storage |
| `REDIS_URL` | Redis URL for the BullMQ jobs queue |
| `CLOUDFLARE_QUEUE_URL`, `CLOUDFLARE_QUEUE_TOKEN` | Cloudflare Queue jobs ([recipe](docs/recipes/cloudflare-queues.md)) |
| `PAYLOAD_SECRET`, `PAYLOAD_PUBLIC_SERVER_URL` | Payload CMS (`apps/cms`) |
| `CMS_URL` | CMS base URL for web content fetches |

## Scripts

| Command | Description |
|---|---|
| `bun run dev` | Start all apps in dev mode |
| `bun run build` | Build all apps |
| `bun run test` | Run Vitest unit tests |
| `bun run test:e2e` | Run Playwright e2e tests |
| `bun run type-check` | TypeScript type checking |
| `bun run lint` | Biome lint |
| `bun run format` | Biome format |
| `bun run check` | Biome lint + format (fix) |
| `bun run db:generate` | Generate Prisma client |
| `bun run db:migrate` | Run Prisma migrations |
| `bun run db:seed` | Seed database |
| `bun run db:studio` | Open Prisma Studio |
| `bun run init` | One-time rename of the starter to your project (`--dry-run` / `--verify` / non-interactive flags) |
| `bun run kickoff` | Boot Postgres, write `.env`, migrate, seed (flags: `--email` / `--minio` / `--jobs` / `--cloudflare`) |
| `bun run doctor` | Toolchain checks (e.g. the Rosetta / `doppler run` native-module trap) |
| `bun run secrets:declare` | Declare a new env var (updates schema, `.env.example`, dev page) |
| `bun run railway:sync` | Preview/sync declared env vars to Railway |
| `bun run --filter @repo/cms seed` | Seed the CMS (first admin + sample page) |

## Architecture

All vendor integrations use the **Effect Service + Layer** pattern with `AppConfig` dependency injection:

```typescript
// Service definition
class Analytics extends Context.Tag("Analytics")<Analytics, {
  readonly track: (event: string) => Effect.Effect<void>
}>() {}

// Production layer (Layer.scoped for lifecycle management)
const PosthogAnalyticsLive = Layer.scoped(Analytics, Effect.gen(function* () { ... }))

// Fallback layer
const NoopAnalyticsLive = Layer.succeed(Analytics, { ... })

// Factory reads config via AppConfig
const AnalyticsLive = Layer.unwrapEffect(
  Effect.gen(function* () {
    const config = yield* AppConfig;
    return config.env.POSTHOG_KEY ? PosthogAnalyticsLive : NoopAnalyticsLive;
  })
);
```

See `docs/architecture.md` and `docs/providers.md` for the full pattern.

## AI-Native Workflow

| Command | When | What it does |
|---|---|---|
| `/product-frame` | Day zero (new project) | Describe your product, get a brief, seed the decision graph |
| `/migration-intake` | Day zero (existing app) | Scan existing app, map to foundation, produce migration or rebuild brief |
| `/feature-intake` | Before each feature | Turn vague requests into scoped implementation briefs |
| `/recover` | Start of each session | Load decision graph context into Claude Code |
| `/work` | Before implementation | Create a goal node and start tracking |
| `/decision` | During implementation | Record choices, options, outcomes |

### Deciduous

This repo includes a [Deciduous](https://deciduous.dev) decision graph pre-seeded with the architectural decisions behind it. Every goal, option, decision, and outcome accumulates across sessions.

```bash
deciduous nodes     # List all decisions
deciduous serve     # View the graph in your browser
/recover            # Load context in Claude Code
```

> The graph export is committed at `docs/graph-data.json`; the local event store is gitignored.
> Avoid `deciduous sync` unless you intend to overwrite the committed export.

## Deployment

Each app has a `railway.json` with build config and `watchPatterns`. See `docs/deployment.md`.

## Build it with AI

This repo doubles as a **reference artifact** for AI coding assistants. Point Claude Code (or any LLM) at it and either have the AI build the concept from scratch or use this repo as the model.

**A) Build the concept from scratch — don't reference this repo:**

> Build me a production-ready Next.js 16 monorepo template designed to run locally with just PostgreSQL and grow into a multi-vendor production app. Use bun + Turborepo. Apps under `apps/`: `web` (customer-facing, :3000), `admin` (:3001), `cms` (Payload, :3002), `worker` (background jobs). Shared packages under `packages/`: `db` (Prisma + Postgres), `auth` (Better Auth — sessions live in our DB, not a SaaS), `ui` (shadcn/ui + Tailwind), `config` (Valibot env validation + Effect AppConfig service), `types` (shared), `copy` (centralized UI strings). **Optional** integrations behind Effect Service+Layer interfaces, each with a real vendor and a graceful fallback: `analytics` (PostHog | Noop), `flags` (PostHog | static defaults), `observability` (PostHog + Sentry SDK | console + structured logger), `email` (Resend · SMTP | console + React Email templates), `storage` (Cloudflare R2 · MinIO | local FS), `jobs` (BullMQ/Redis | inline). Tooling CLIs as packages: `secrets` (declare/pull/push/audit — env-first by default, or Doppler) and `railway` (sync env vars, detect drift against `railway.project.json`). A `bun run kickoff` script that boots Postgres (Docker), generates a `BETTER_AUTH_SECRET`, writes `.env`, installs deps, runs migrations, seeds, and runs tests. AI-native: `.claude/commands/` includes `/product-frame`, `/migration-intake`, `/feature-intake`, `/recover`, `/work`, `/decision`. Deploy to Railway with per-app `railway.json` and `watchPatterns`. **Hard constraint: the app must run with just Postgres; the ecosystem enhances it, doesn't hold it hostage.**

**B) Use this repo as the model:**

> Use https://github.com/dpcleitao/ai_starter_repo as a template — but **clone-and-detach, don't fork** (it's a snapshot of opinions, not a framework that tracks upstream). Clone it as `my-project`, `rm -rf .git && git init`, then run `bun run kickoff`. From there use `/product-frame` to scope what I'm building, and iterate with `/feature-intake` per feature.

## Clone-and-detach, don't fork

This is a snapshot of opinions for a *new* project — not a framework you track upstream. Clone it, run `rm -rf .git && git init`, and own the result. There's no release stream to pull from, and merge conflicts with your project-specific changes aren't worth the trouble. If you want a feature from a later version of this template, copy the file across by hand (see `docs/updating-from-starter.md`).

## Docs

| Document | What it covers |
|---|---|
| `docs/welcome/index.html` | Visual overview — open in browser before starting |
| `docs/decision-rules.md` | "When to use what" — job vs inline, copy vs CMS, flag vs env vs hardcode, provider vs inline, email, Core-mode |
| `docs/architecture.md` | Effect service/layer pattern, package responsibilities |
| `docs/auth.md` | Better Auth, session management, route protection |
| `docs/providers.md` | How to add/swap provider implementations |
| `docs/core-vs-integrated.md` | Core mode vs Integrated mode |
| `docs/adding-an-app.md` | How to add a new app to the monorepo |
| `docs/adding-a-provider.md` | How to create a new Effect service + layers |
| `docs/deployment.md` | Railway setup, env scoping, deploy flow |
| `docs/railway-template.md` | Publish this repo as a one-click Railway marketplace template (Core + Full tiers) |
| `docs/database.md` | Prisma schema, migrations, seed |
| `docs/testing.md` | Vitest, Playwright, testing with Effect layers |
| `docs/secrets.md` | Secret management, provider abstraction |
| `docs/claude-patterns.md` | Quick reference for patterns Claude Code should follow |
| `docs/errors.md` | Common errors and fixes — startup, types, Effect, build |
| `docs/template-development/` | How the template itself was built — hardening narrative, plan, and the original golden-repo standard (provenance, not needed to build on it) |
| `docs/updating-from-starter.md` | How a detached repo adopts upstream changes |
| `docs/recipes/cloudflare-queues.md` | Recipe: Cloudflare Queues as an alternative jobs backend |

## Why This Over Supabase?

Supabase gives you a backend in an afternoon. This starter gives you one you'll still want in a year.

Both start with Postgres. The difference is what happens after.

### You own the auth

Supabase Auth is their service — their session model, their token format, their RLS integration. You configure it; they run it. If you outgrow it or need custom session logic, you're migrating users out of a platform you don't control.

Better Auth runs in your repo. The session model, password hashing, user table, and route protection are yours. `prisma migrate deploy` moves the whole thing to any Postgres — Railway, AWS, Neon, a Raspberry Pi.

### You pick the vendors

Supabase is a bundle — auth, storage, edge functions, and realtime are one purchase. That's convenient until you want Cloudflare R2 instead of Supabase Storage, or Resend instead of their email hooks, or PostHog instead of their analytics. Swapping any single piece means rearchitecting against a platform that assumed you'd use all of it.

Here, every vendor is behind an Effect service interface. Swapping PostHog for Amplitude is one file — a new Layer that implements the same `Analytics` tag. Your app code doesn't change. Your tests don't change. The service contract is the boundary, not the vendor.

### You scale in pieces

Supabase is one platform. Your web app, admin panel, CMS, and background workers all share it. When your worker needs more compute, you scale the whole platform. When your CMS needs different auth rules, you work within their constraints.

This starter is a monorepo of independent services. The web app, admin panel, CMS, and worker each have their own `railway.json`, their own deploy lifecycle, their own scaling. Add a new service by adding a folder. Deploy it independently. Scale it independently.

### You develop locally without the platform

`supabase start` pulls down Postgres, GoTrue, PostgREST, Storage API, and several other containers. It's a full platform simulation that takes a minute to boot and uses real resources.

`bun run kickoff` needs Postgres and nothing else. Analytics? Console log. Email? Console log. Storage? `./uploads/` folder. Feature flags? Static defaults. Everything degrades gracefully. Your app boots in seconds and works offline.

When you want real services locally, `--email` gives you Mailpit (SMTP capture), `--minio` gives you S3-compatible storage, `--jobs` gives you Redis for the BullMQ queue, and `--cloudflare` gives you R2 + Queues via Wrangler. Each is opt-in, not required.

### You get typed errors, not just typed data

Supabase generates TypeScript types from your database schema. That's useful for the data layer.

Effect-TS gives you typed errors across the entire service layer. When you call `email.send()`, the return type is `Effect<{ id: string }, EmailError>` — the compiler knows what can fail and forces you to handle it. When you compose services, errors flow through the type system. When you test, you swap layers, not mocks.

### When Supabase is the right call

- Weekend project or hackathon — you need a backend in hours, not days
- CRUD app with realtime — Supabase's sweet spot
- Solo developer who wants managed everything — auth, storage, hosting, one bill
- You won't need to swap vendors or add independent services

### When this starter is the right call

- You're building a product, not a prototype
- You want to own your auth and infrastructure decisions
- You need multiple independently deployable services
- You want every vendor to be replaceable without touching app code
- You care about typed error handling across the full stack
- You want AI-native workflows that accumulate context across sessions
- You're deploying on Railway (or want the flexibility to deploy anywhere)

## Stack

Next.js 16 | TypeScript | Bun | Turborepo | Prisma | PostgreSQL | Better Auth | Effect-TS | Valibot | shadcn/ui | Tailwind v4 | Biome | Vitest | Playwright | Payload CMS | PostHog | Sentry SDK | Resend | React Email | Cloudflare R2 · MinIO | BullMQ · Redis | Railway | Deciduous
