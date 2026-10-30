# starter-repo

> _A product built on the [ai_starter_repo](https://github.com/dpcleitao/ai_starter_repo) foundation. **Replace this line** with a sentence about what you're building._

Runs on your computer with no accounts or keys: a simple website needs nothing but Bun, and a dashboard or app adds a local Postgres. Every other integration degrades to a safe local stand-in until `/go-live` wires it up.

## Project lifecycle

1. **Start locally:** `/project-kickoff` in Claude Code. Records the setup decisions in [`PROJECT.md`](PROJECT.md) and starts a local preview.
2. **Build and review** against the local preview.
3. **Save to GitHub** when you want a backup or to share it: ask Claude to "save to GitHub".
4. **Go live:** `/go-live` sets up domains, Doppler, Railway, PostHog, Resend and Turnstile, deploys staging and runs `/pre-launch-check`.
5. **Launch:** follow [`docs/LAUNCH-PLAN.md`](docs/LAUNCH-PLAN.md), then `/launch-check` on the live domain.

## Quick start

Claude runs these for you. Prerequisites: [Bun](https://bun.sh), plus Docker only if the project has a database.

```bash
bun install
bun run kickoff        # database projects only: boots Postgres, writes .env, runs migrations + seed
bun run dev            # web :3000 · admin :3001 · cms :3002 (whichever exist)
```

Add optional backends to the local stack as you need them:

```bash
bun run kickoff --email     # Mailpit (SMTP)
bun run kickoff --minio     # S3-compatible storage
bun run kickoff --jobs      # Redis + BullMQ worker
```

## How it's organized

- **Apps** — `apps/web` (customer-facing), `apps/admin`, `apps/cms` (Payload), `apps/worker` (background jobs).
- **Packages** — `db` (Prisma/Postgres), `auth` (Better Auth), `ui`, `config`, `copy`, `types`, plus the optional Effect services (`analytics`, `flags`, `observability`, `email`, `storage`, `jobs`) and the `secrets` CLI.

See [`CLAUDE.md`](CLAUDE.md) for the architecture agreement and [`docs/`](docs/) for details.

## Core mode vs integrated

The app starts and runs with only Postgres + Better Auth. Optional integrations activate when their env vars are present, otherwise they fall back:

| Service | Integrated | Local fallback |
|---|---|---|
| Analytics / Flags / Observability | PostHog (+ Sentry SDK) | Noop / static defaults / console |
| Email | Resend · SMTP | console (or Mailpit via `--email`) |
| Storage | Cloudflare R2 · S3 | local `./uploads/` (or MinIO via `--minio`) |
| Jobs | BullMQ / Redis | inline/synchronous (or `--jobs`) |
| CMS | Payload (`apps/cms`) | `packages/copy` strings |

`InlineJobsLive` and the local filesystem store are dev / single-instance only — production at scale runs jobs on Redis and storage on R2. See [`docs/core-vs-integrated.md`](docs/core-vs-integrated.md).

## Building features

- Scope a vague request with `/feature-intake`.
- **Which package/pattern?** → [`docs/decision-rules.md`](docs/decision-rules.md) (when to queue a job, add a flag, use the CMS, etc.).
- New env var? → `bun run secrets:declare <NAME> --scope <…>` (never hand-edit the env schema). See [`docs/secrets.md`](docs/secrets.md).

## Common commands

```bash
bun run type-check                # typecheck
bun run check / check:ci          # lint + format (fix / check-only)
bun run test                      # unit/integration
bun run test:e2e                  # Playwright (needs running app + DB)
bun run db:migrate / db:seed / db:studio
bun run build                     # build all apps
```

Pre-commit gate: `bun run type-check && bun run test && bun run check:ci`.

## Deployment

Deploys to [Railway](https://railway.app) by app/service folder. See [`docs/deployment.md`](docs/deployment.md).

## Documentation

[`docs/`](docs/) covers architecture, auth, providers, database, secrets, testing, and deployment. Start with [`docs/decision-rules.md`](docs/decision-rules.md). The foundation's own development docs are archived under [`docs/template-development/`](docs/template-development/).

---

_Built on [ai_starter_repo](https://github.com/dpcleitao/ai_starter_repo). To pull a later improvement from the foundation into this detached repo, see [`docs/updating-from-starter.md`](docs/updating-from-starter.md)._
