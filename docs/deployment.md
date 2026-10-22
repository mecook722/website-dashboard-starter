# Deployment (Railway)

## Getting the services onto Railway

Every service's build, start, watch paths, and healthcheck are **already defined in its
`apps/<app>/railway.json`** (config-as-code). The job is to make each Railway service *use* that
file — **not** to re-enter those commands in the dashboard.

> **⚠️ For AI agents (read this first).** Do **not** hand-write build/start commands in the Railway
> UI, and do **not** set a service's **Root Directory** to `apps/<app>`. This is a *shared* Bun
> workspace: the build (`bun install --frozen-lockfile && bun run --filter …`) needs `packages/` and
> the root lockfile, and Railway's Root Directory setting **isolates** a service to that folder
> ("Railway will only pull down files from that directory"), which breaks it. The per-service
> `railway.json` is the source of truth — wire each service to it (below). The Railway **CLI cannot
> set Root Directory or the config-as-code path** — those are dashboard (or GraphQL API) settings.

### Easiest — import the repo (auto-detects the monorepo)

Create the project via **[railway.com/new](https://railway.com/new) → Deploy from GitHub repo**.
Railway auto-detects the Bun workspace, **stages a service per app**, and wires each service's
build/start/watch **and its `apps/<app>/railway.json`** automatically. Then:

- **Deselect** any `packages/*` library it staged — only `web`, `admin`, `cms`, `worker` deploy.
- Set **`worker`** to the **Cron** service type (its `railway.json` carries `cronSchedule`).
- Add a **PostgreSQL** plugin (and **Redis** if you want the BullMQ jobs queue).

### Manual — create empty services

Adding a service to an *existing* project connects **one** service at a time. For each, in the
service **Settings**:

- **Root Directory = repo root** (leave it unset / `/`). Never `apps/<app>` — see the agent warning
  above.
- **Config-as-code file path = the absolute `/apps/<app>/railway.json`.** Per Railway's docs, *"the
  Railway Config File does not follow the Root Directory path — you specify the absolute path."* This
  is what makes the service use its version-controlled build/start/watch/healthcheck.

| Railway service | Type | Config-as-code file path | Notes |
|---|---|---|---|
| `web` | Service | `/apps/web/railway.json` | healthcheck `/api/health`; `db:migrate:deploy` pre-deploy |
| `admin` | Service | `/apps/admin/railway.json` | |
| `cms` | Service | `/apps/cms/railway.json` | Payload admin |
| `worker` | **Cron** | `/apps/worker/railway.json` | `cronSchedule` from the config |

**Service names matter.** They must match the keys in `railway.project.json → serviceMap` so
`bun run railway:sync` knows which Railway service maps to which app under `apps/`.

## Topology

The monorepo is a single Railway **project**. Each app under `apps/*` is a service inside that project. Env vars live at two levels:

- **Project-level shared variables** — every var declared in `packages/config/src/env.ts` with `secretMeta({ scope: "shared" | [...apps] })` lands here. Each service reads them via `${{shared.NAME}}`.
- **Service-level references** — each service only references the shared vars its scope includes. `web` pulls `DATABASE_URL`, `RESEND_API_KEY`, etc.; `worker` pulls `DATABASE_URL` and `REDIS_URL`; neither sees vars scoped outside them.

`bun run railway:sync` reads the manifest and maintains this layout automatically. Hand-driven vars (set in the Railway dashboard, not declared in the manifest) are classified as `unmanaged` and never touched.

## Per-app configuration

Every `apps/*/railway.json` ships with:

- `build.builder` — `RAILPACK` (successor to the deprecated Nixpacks builder)
- `build.buildCommand` — **filtered** so only that app's bundle is built. Don't rely on Railpack's default (it runs the root Turbo build, which builds every app and can OOM on cold starts).
- `build.watchPatterns` — covers `apps/<name>/**`, `packages/**`, plus repo-root build inputs (`bun.lock`, `package.json`, `.nvmrc`, `tsconfig.json`, `turbo.json`, `biome.json`, `bunfig.toml`). Root-level changes (e.g. a `.nvmrc` Node bump) must trigger a rebuild.
- `deploy.startCommand` — workspace-filtered start command
- `deploy.healthcheckPath` — `/api/health` on `web` only

The web app ships `apps/web/src/app/api/health/route.ts` returning `{ ok: true }` — keep it (or replace with a richer check). Railway fails the deploy if it returns non-2xx.

### `bun install --frozen-lockfile`

The `buildCommand` on every service starts with `bun install --frozen-lockfile`. Without `--frozen-lockfile`, Railway can drift the lockfile on every build and cache invalidation gets weird.

### Prisma client regeneration

`packages/db/package.json` has `"postinstall": "prisma generate"`. Railway runs `bun install` then `bun run ... build` separately, so without `postinstall` the first deploy of any app that imports `@repo/db` will fail with a missing Prisma client. Don't remove the script.

## Database migrations — single runner, `web` only

Migrations run via `preDeployCommand` on `apps/web/railway.json` **only**:

```json
{
  "deploy": {
    "preDeployCommand": "bun run db:migrate:deploy"
  }
}
```

`prisma migrate deploy` is safe and non-interactive. `admin`, `cms`, and `worker` have no `preDeployCommand` — they see an already-migrated schema. Putting `preDeployCommand` on multiple services creates races on parallel deploys and intermittent failures.

## Worker is a Cron service, not a long-running process

`apps/worker` is wired as a Railway Cron service:

```json
{
  "deploy": {
    "cronSchedule": "0 0 * * 1",
    "startCommand": "bun run --filter @repo/worker cron:weekly",
    "restartPolicyType": "NEVER"
  }
}
```

Two entrypoints share logic via `weekly.ts`:

- `src/index.ts` — long-running dev wrapper used by `bun run --filter @repo/worker dev`
- `src/cron-weekly.ts` — one-shot Cron entrypoint: boots runtime, runs the job, disposes layers, `process.exit(code)`
- `src/weekly.ts` — shared job body

The build emits both bundles: `bun build src/index.ts src/cron-weekly.ts --outdir dist --target bun`.

**`restartPolicyType: NEVER` is critical.** Cron services don't restart by default, but making it explicit prevents a clean exit (code 0) from being treated as a crash and looped.

### Cron jobs must be idempotent

A Cron retry after a crash, or a manual re-run from the dashboard, will fire the job again. Make idempotency a contract, not a hope:

- Guard email sends with a unique constraint like `(recipientId, kind, period)`. Duplicate sends throw and roll back.
- `updateMany` on rows already at the target state is a no-op (affects 0 rows).
- Any external side effect should carry a deterministic key for dedup.

The shipped `weekly.ts` is a worked example — replace its body, keep the contract.

## Service-to-service references

Railway exposes references like:
- `${{Postgres.DATABASE_URL}}` — full Postgres connection string
- `${{Postgres.PGHOST}}`, `${{Postgres.PGPORT}}`, etc.

Use these when setting a shared variable's value (e.g. set `shared.DATABASE_URL = ${{Postgres.DATABASE_URL}}` once at the project level; every service then links via `${{shared.DATABASE_URL}}`).

## Shared-variable prefix (`sharedPrefix`)

`railway.project.json` ships with `"sharedPrefix": "<APP>_"` as a placeholder. The literal placeholder string is treated as **no prefix** so the field is visible without being load-bearing.

Set it to a real prefix when you want to put multiple repos in one Railway project without colliding on shared keys:

```json
{ "sharedPrefix": "ACME_" }
```

Effect on a manifest var named `DATABASE_URL`:

| Layer | Value |
|---|---|
| Project shared bucket key | `ACME_DATABASE_URL` |
| Service container env name | `DATABASE_URL` (libraries read this directly) |
| Service reference value | `${{shared.ACME_DATABASE_URL}}` |

`bun run railway:sync` handles the mapping automatically. Delete the field (or set it to `""`) to opt out entirely.

## One-time Railway setup

1. Create the project and its services — see [Getting the services onto Railway](#getting-the-services-onto-railway) above. Prefer **railway.com/new → Deploy from GitHub** (auto-detects the monorepo and wires each `apps/<app>/railway.json`); or create empty services and set each one's **config-as-code path** to the absolute `/apps/<app>/railway.json` (Root Directory stays repo root).
2. Confirm `worker` is the **Cron** service type, and deselect any staged `packages/*`.
3. Add a **PostgreSQL** plugin (and **Redis** for the jobs queue). Postgres provides `${{Postgres.DATABASE_URL}}`.
4. Create a project-scoped API token at https://railway.com/account/tokens. Store it in your secret manager or env (e.g. Doppler: `doppler secrets set RAILWAY_API_TOKEN`).
5. Copy the Railway project ID into `railway.project.json` at the repo root, replacing `REPLACE_WITH_RAILWAY_PROJECT_ID`. Decide whether to pick a real `sharedPrefix` or remove the placeholder.
6. Export the token and run a dry-run sync:
   ```bash
   export RAILWAY_API_TOKEN=…   # from railway.com/account/tokens (or: doppler secrets get RAILWAY_API_TOKEN --plain)
   bun run railway:sync
   ```
7. Review the diff. If it looks right, apply it:
   ```bash
   bun run railway:sync -- --apply
   ```

> **Using Doppler?** Steps 5–8 (`railway:sync`) are the **provider-neutral** path. With Doppler you can instead use Doppler's **native Railway integration**: `bun run doppler:bootstrap` scaffolds a Common + per-service Doppler project topology, `bun run secrets:railway-plan` prints which Doppler project wires to which Railway service, and you connect them once in the Doppler dashboard. See [`docs/secrets.md`](secrets.md).

## Adding a new env var that needs to reach production

1. `bun run secrets:declare NEW_VAR --scope web --sensitive`
2. Fill the real production value in your secret manager (or directly in the Railway project-level shared variable for this environment)
3. Roll it up to Railway — `bun run railway:sync` to preview, then `bun run railway:sync -- --apply` to write. (On Doppler's native integration, set the value in the matching `<prefix>-<service>` or `<prefix>-common` Doppler project and the sync carries it.)

The pre-commit hook guarantees the declaration step can't be skipped — `process.env.NEW_VAR` referenced anywhere in the codebase without being declared will block the commit.

## Cross-subdomain auth (web ↔ admin)

`packages/auth/src/server.ts` reads two env vars and configures Better Auth accordingly:

```
AUTH_COOKIE_DOMAIN=.example.com                                        # leading dot is required
AUTH_TRUSTED_ORIGINS=https://example.com,https://admin.example.com
```

In dev neither is set; `trustedOrigins` falls back to `http://localhost:3000` and `http://localhost:3001` so the web↔admin split just works locally. In production both must be set per environment (staging uses a different cookie domain, e.g. `.staging.example.com`). Both are declared with `scope: "shared"` in the manifest.

Without these set in prod, sessions from `example.com` are invisible to `admin.example.com` and the admin dashboard 401's.

## Browser analytics + GDPR consent

The `web` app mounts `<AnalyticsProviders>` in the root layout (`apps/web/src/app/layout.tsx`). Two integrations are wired and both are gated on a single opt-in consent toggle:

- **PostHog (primary)** — `NEXT_PUBLIC_POSTHOG_KEY` / `NEXT_PUBLIC_POSTHOG_HOST`. Loaded with `persistence: 'memory'`, `disable_persistence: true`, `opt_out_capturing_by_default: true`, autocapture + pageviews off — i.e. no cookies, no localStorage, nothing sent until the user accepts. On accept the provider calls `posthog.set_config(...)` and `opt_in_capturing()`.
- **Google Analytics 4 (secondary)** — `NEXT_PUBLIC_GA_MEASUREMENT_ID` (e.g. `G-XXXXXXXXXX`). gtag is loaded with Consent Mode v2 defaults of `analytics_storage: 'denied'` and the same for `ad_*`. Pre-consent, GA sends "cookieless" pings only; on accept a `consent('update', { ... 'granted' })` event flips it to full measurement.

The banner itself lives at `packages/ui/src/components/consent-banner.tsx` (`ConsentBanner` — bottom-right toast, "Accept" / "Decline" buttons). State + persistence are owned by `ConsentProvider` (`packages/ui/src/hooks/use-consent.tsx`) which writes `analytics-consent=granted|denied` to `localStorage`. Both apps can reuse the same provider; only `web` mounts it today.

If you ship without setting either of the env vars, that integration is silently skipped — there's no degraded state to manage.

## Running scripts against the Railway DB from your laptop

`DATABASE_URL` inside a Railway runtime is **internal-only** — it resolves to a `*.railway.internal` host that only Railway-runtime processes can reach. Running `railway run --service web -- bun run db:seed` from your laptop will fail with "Can't reach database server".

Postgres also exposes `DATABASE_PUBLIC_URL` (Railway's TCP proxy, `mainline.proxy.rlwy.net`). Swap it in for one-shot scripts:

```bash
railway run --service Postgres-<ID> -- bash -c \
  'export DATABASE_URL="$DATABASE_PUBLIC_URL"; bun run db:seed'
```

Discover the actual Postgres service name (it's usually `Postgres-XXXX`, not just `postgres`) with:

```bash
railway status --json | jq '.services.edges[].node.name'
```

## Railway CLI gotchas

- **`railway domain` (no args) is a CREATE command, not a query.** It silently attaches a new public HTTP gateway to whichever service is currently linked. There is no `railway domain list` or `railway domain remove` in CLI v4.x — removal is dashboard-only. Always pass `--service <name>` if you really need to attach a domain, and confirm you're pointing at a web service.
- **Inspect existing domains via `railway status --json`** (parse `services[].serviceInstances[].domains.serviceDomains[]` and `customDomains[]`).
- **Don't share one Postgres across environments.** Production and staging must each have their own DB service inside their respective Railway environments. Migrations against a shared DB will eventually clobber prod.
- **Email sends from staging.** Set `EMAIL_FROM` and `RESEND_API_KEY` per environment, or leave `RESEND_API_KEY` unset in staging so it falls through to `ConsoleEmailLive`. Real emails from staging are a footgun.

## Preview environments

Railway preview environments (created per PR) detect as a non-`production`/non-`staging` environment name. v1 behavior: preview envs inherit staging's shared vars but get their own ephemeral `DATABASE_URL` from the Railway-provisioned preview Postgres. More granular per-preview scoping can be added via `valueFor(name, tier)` callbacks in `packages/railway/src/sync.ts`.

## Deploy on Railway button (marketplace template)

Publishing this repo as a one-click Railway template — the tiers, the per-service config paths, the
variable mapping (`${{secret(32)}}` + plugin references), and the publish + button steps — is its own
runbook: **[`docs/railway-template.md`](railway-template.md)**.

The button, once you have a published template code:
```markdown
[![Deploy on Railway](https://railway.com/button.svg)](https://railway.com/new/template/<TEMPLATE_CODE>?utm_medium=integration&utm_source=button&utm_campaign=ai_starter_repo)
```
