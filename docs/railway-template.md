# Deploying this repo as a Railway template

A Railway **template** is a one-click _Deploy on Railway_ blueprint published to the
[Railway marketplace](https://railway.com/templates). It is a **dashboard object that points at
this repo** — not a file in the repo. The same `ai_starter_repo` stays your daily driver; the
template just references it and deploys the services from the per-service `apps/*/railway.json`.
So: **single repo, no fork, and nothing about how you build day to day changes.**

> **Why not `.railway/railway.ts` (Infrastructure as Code)?** Railway forbids a service being
> managed by both `railway.json` and IaC. We keep the per-service `railway.json` (they already work
> for daily deploys), so the template is defined in the dashboard instead. IaC stays an optional
> future choice, not a requirement.

## Tiers — publish more than one

Cheapest-first. Each tier is its own template with its own Deploy button.

| Tier | Services | For |
|---|---|---|
| **Core** | `web` + Postgres | The 30-second deploy — a full auth flow on nothing but Postgres. Cheapest. |
| **Full** | `web` + `admin` + `cms` + `worker` + Postgres + Redis | The whole stack: admin app, Payload CMS, BullMQ background jobs. |

Build **Core** first; **Full** is Core plus the extra services and their variables.

## Per-service settings (in the template composer)

All services share **one GitHub source** (this repo). Because it's a Bun-workspace ("shared")
monorepo, every service keeps **Root Directory = repo root** (never `apps/<app>` — that isolates the
build from the workspace), and each service points its **config-as-code file path** at the **absolute**
path of its `railway.json`. Per Railway's docs the config file *does not follow the Root Directory*, so
the leading `/` matters:

| Service | Config-as-code file path (Settings) | Public networking | Notes |
|---|---|---|---|
| `web` | `/apps/web/railway.json` | Generate domain (HTTP) | healthcheck `/api/health`; runs `db:migrate:deploy` pre-deploy |
| `admin` | `/apps/admin/railway.json` | Generate domain (HTTP) | Full tier |
| `cms` | `/apps/cms/railway.json` | Generate domain (HTTP) | Payload admin — Full tier |
| `worker` | `/apps/worker/railway.json` | none | weekly Cron; Full tier |

> **Tip:** if you build the source project via **railway.com/new → Deploy from GitHub** (instead of
> the composer), Railway auto-detects the Bun monorepo and wires each `railway.json` for you — then
> "Generate Template from Project." Either way, **don't hand-write build/start commands** — they live
> in the `railway.json`. See [`deployment.md`](deployment.md#getting-the-services-onto-railway).

Add the **Postgres** plugin (Core + Full) and the **Redis** plugin (Full). See Railway's
[shared-monorepo guide](https://docs.railway.com/deployments/monorepo#deploying-a-shared-monorepo).

## Variables — the part that makes one-click work

Set these per service in the composer. Most are auto-filled by Railway
[template functions](https://docs.railway.com/templates/create#template-variable-functions) and
[reference variables](https://docs.railway.com/variables#reference-variables), so a **Core deploy
needs zero user input.**

**Auto-generated** — `${{secret(32)}}` (Railway generates a fresh value per deploy):

| Variable | Service |
|---|---|
| `BETTER_AUTH_SECRET` | `web` (Full: shared across services) |
| `PAYLOAD_SECRET` | `cms` (Full) |

**Service / plugin references:**

| Variable | Value | Tier |
|---|---|---|
| `DATABASE_URL` | `${{Postgres.DATABASE_URL}}` | Core + Full |
| `REDIS_URL` | `${{Redis.REDIS_URL}}` | Full |
| `BETTER_AUTH_URL`, `NEXT_PUBLIC_BETTER_AUTH_URL` | `https://${{RAILWAY_PUBLIC_DOMAIN}}` (each web/admin service's own URL) | Core + Full |
| `CMS_URL` (web), `PAYLOAD_PUBLIC_SERVER_URL` (cms) | `https://${{cms.RAILWAY_PUBLIC_DOMAIN}}` | Full |

**Optional integrations — leave blank.** Core mode degrades gracefully (Noop/Console/Local/Inline
fallbacks), so an unset value never breaks the deploy. The deployer fills these in later if they
want the integration: `POSTHOG_KEY` / `NEXT_PUBLIC_POSTHOG_KEY` / `NEXT_PUBLIC_POSTHOG_HOST`,
`NEXT_PUBLIC_SENTRY_DSN`, `NEXT_PUBLIC_GA_MEASUREMENT_ID`, `RESEND_API_KEY` / `EMAIL_FROM` /
`SMTP_URL`, `R2_*` / `S3_ENDPOINT`, `AUTH_COOKIE_DOMAIN` / `AUTH_TRUSTED_ORIGINS`.

> This mapping mirrors `packages/config/src/env.ts`. Only `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`,
> and `DATABASE_URL` are **required** — and all three are auto-filled above, which is the whole
> Core-mode payoff showing up at the template layer.

## Creating the template

Two ways ([Railway docs](https://docs.railway.com/templates/create)):

1. **From scratch** — Workspace → **Templates** → **New Template** → add each service (source = this
   repo), set its config path + variables above, add the Postgres/Redis plugins → **Create Template**.
2. **From a project** — deploy the stack once into a Railway project, wire it up as above, then
   **Project Settings → Generate Template from Project** → confirm.

## Publishing + the Deploy button

Publish from Workspace → **Templates** → **Publish**. Published templates appear in the marketplace
and are eligible for [kickbacks](https://docs.railway.com/templates/kickbacks) (up to 25% for OSS).
Publishing yields a template **code**; drop the button into the README per tier:

```md
[![Deploy on Railway](https://railway.com/button.svg)](https://railway.com/new/template/<TEMPLATE_CODE>?utm_medium=integration&utm_source=button&utm_campaign=ai_starter_repo)
```

## Keeping one-click deploys stable

A template points at a branch (default `main`). If you'd rather one-click deploys track a *curated*
snapshot than live `main`, point the template at a `release` branch and merge to it when you cut a
known-good template state. That's a **branch, not a second repo** — consistent with the single-repo
decision.
