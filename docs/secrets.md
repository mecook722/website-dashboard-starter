# Secret Management

## Overview

Every managed env var is declared in a single source of truth — the Valibot schema at `packages/config/src/env.ts` — using `secretMeta()` annotations for scope (which apps need it) and sensitivity. A TypeScript CLI (`@repo/secrets`) reads that manifest and does the rest: regenerating `.env.example` and `.env.template`, pulling values from your active secret manager into per-app `.env.local` files, and creating placeholder items when new vars are declared. Railway sync (`@repo/railway`) reads the same manifest to roll vars up to the Railway project level as shared variables and link them to the services whose scope includes them.

Hand-driven env vars (set directly in `.env.local` or the Railway dashboard) are never touched by sync. Only vars declared in the manifest are managed.

## The workflow

### Adding a new env var

```bash
# AI agents and humans run the same command:
bun run secrets:declare STRIPE_WEBHOOK_SECRET --scope web --sensitive --description "Stripe webhook signing secret"
```

`secrets:declare` does all of this in one step:
1. Inserts the var into `packages/config/src/env.ts` with a `secretMeta()` annotation
2. Regenerates `.env.example`, `.env.template`, and `apps/web/src/app/dev/manifest.data.ts`
3. Creates a placeholder in your active secret manager (Doppler), if one is selected

Fill the real value in your secret manager, then `bun run secrets:pull` to hydrate `.env.local`.

### The pre-commit hook

`scripts/setup-hooks.sh` installs a pre-commit hook that runs `secrets:audit --staged`. Any `process.env.X` reference in your staged files that isn't declared in the manifest blocks the commit. Fix by running `secrets:declare`.

Run `bash scripts/setup-hooks.sh` once after cloning.

### Pulling secrets locally

```bash
bun run secrets:pull               # tier: local (default)
bun run secrets:pull --tier=staging
```

Writes to each app's `.env.local` (`apps/web/.env.local`, `apps/admin/.env.local`, etc.) — only the vars whose scope includes that app. Hand-driven lines you've added are preserved below an `# --- unmanaged ---` marker. `REPLACE_ME`/empty placeholders are skipped so unconfigured vars stay on their Core fallback.

**On Doppler (Common + per-service topology):** pull resolves each app's **shared** vars from the `<prefix>-common` project and its **own** vars from the `<prefix>-<app>` project, merging both into the app's `.env.local`. For each project it reads the **`dev_personal`** branch config when one exists (your personal local overrides, which inherit `dev`), otherwise plain `dev` — so personal tweaks are per-developer and never touch deployment. (Use `--project <prefix>` if your Doppler projects don't use the repo-dir prefix.) Under `env`, pull is a no-op — values live in `.env`/your host dashboard.

### Switching providers

```bash
bun run secrets:switch env         # .env-first — no secret manager (the default)
bun run secrets:switch doppler
```

Writes `.secrets-provider` at repo root (gitignored) and regenerates `.env.template` for the target provider — Doppler refs for `doppler`, or plain `KEY=` lines for `env`.

**`env` (the default — no secret manager).** When no `.secrets-provider` is set (a fresh clone or a one-click Railway deploy), the CLI runs in `env` mode: values live directly in your `.env` / `apps/<app>/.env.local` files and in your host's dashboard (e.g. Railway). `secrets:declare` still updates the manifest and regenerates the env files; `secrets:pull`/`secrets:push` are friendly no-ops (there's no external store). Upgrade to Doppler any time with `secrets:switch doppler`.

### Getting vars to Railway

Two paths, depending on your secret provider:

**Doppler → Doppler's native Railway integration (recommended for Doppler users).** `doppler:bootstrap` scaffolds a Common + per-service Doppler project topology (see [Bootstrapping Doppler projects](#bootstrapping-doppler-projects-common--per-service-topology)); you wire each Doppler project to its Railway target once in the dashboard. `secrets:railway-plan` prints the exact map:

```bash
bun run secrets:railway-plan    # Doppler-project → Railway-service wiring map
```

**Everyone else → `railway:sync` (the provider-neutral path).** The monorepo is the Railway **project** (top-level env namespace); each app is a **service**. `railway:sync` reads the manifest and:
- Puts every declared var at the Railway project level as a shared variable
- Links each service to only the shared vars its scope includes (`${{shared.X}}`)
- Leaves hand-driven Railway variables alone (classified as `unmanaged`)

```bash
bun run railway:sync            # dry-run by default — shows the diff
bun run railway:sync -- --apply # actually write
```

Requires `RAILWAY_API_TOKEN` in env and `railway.project.json` at repo root (with the project ID + Railway-service-name → app-folder mapping). Create the token at https://railway.com/account/tokens and store it in your secret manager.

## Providers

| Provider | Selector | CLI Required |
|---|---|---|
| **env** (default — `.env`-first, no manager) | `secrets:switch env` | none |
| **Doppler** | `secrets:switch doppler` | `doppler` |

### Bootstrapping Doppler projects (Common + per-service topology)

For a fresh repo on Doppler, run once after `doppler login`:

```bash
bun run doppler:bootstrap                            # prefix = repo dir name, tiers = dev,stg,prd
bun run doppler:bootstrap --project waitlist         # override the project-name prefix
bun run doppler:bootstrap --tier dev                 # subset of tiers
bun run doppler:bootstrap --dry-run                  # preview the full plan, no Doppler calls
bun run doppler:bootstrap --overwrite                # re-set REPLACE_ME on existing keys
```

This scaffolds a **Common + per-service topology**: a `<prefix>-common` project holding the shared vars, plus one `<prefix>-<service>` project per service that has its own vars (web/admin/cms/worker), each with `dev/stg/prd` configs and `REPLACE_ME` placeholders. Placement follows the manifest `scope` — `shared`→Common, single-service→that project, a subset→**each** listed service's project (which is how the same var name can hold a *different value per service*, e.g. `NEXT_PUBLIC_SITE_URL` = `example.com` for web vs `admin.example.com` for admin). This pairs with Doppler's native Railway integration: Common → all services, each `<prefix>-<service>` → its Railway service (`bun run secrets:railway-plan` prints the map).

Choosing Doppler in `bun run init` (or `kickoff --secrets=doppler`) now sets the active provider automatically and, interactively, offers to run the scaffold. The command is idempotent: existing projects, configs, and secrets are detected and skipped (use `--overwrite` to re-set placeholders). Real values must still be filled in via `doppler secrets set` or the dashboard.

The legacy shell scripts at `scripts/secrets/{doppler,manual}.sh` continue to work with the `kickoff` flow. New commands (`declare`, `pull`, `push`, `audit`, `generate`) use the TS adapters.

## Variable classification

Every variable declared in `packages/config/src/env.ts` has:

- **scope** — `"shared"` (all apps) or an array like `["web", "worker"]`
- **sensitive** — truthy means the value must not be committed or exposed
- **required** — derived from whether the schema is wrapped in `v.optional(...)`
- **publicExposed** — derived from a `NEXT_PUBLIC_` prefix

## Doppler reference structure

Under `doppler`, each managed var is referenced by its own name and resolved at pull time via
`doppler secrets download`. The Common + per-service topology above determines which Doppler project
each var is read from. See [Bootstrapping Doppler projects](#bootstrapping-doppler-projects-common--per-service-topology).

## Security rules

- Secrets must never be committed
- `.env` / `.env.local` / `.env.*.local` are gitignored
- `.env.example` contains placeholders only (auto-generated)
- `.env.template` contains provider reference paths, or plain `KEY=` lines under `env` (auto-generated)
- `.secrets-provider` is per-developer and gitignored
- `railway.project.json` is committed (the project ID is not a secret; the API token is)
- Apps consume validated env through `@repo/config`, not raw `process.env`. The audit allowlist exempts runtime plumbing like `NODE_ENV` and `NEXT_PUBLIC_BETTER_AUTH_URL` (which is declared but treated as public).

## Reference

- `bun run secrets:declare <NAME> --scope <...>` — add a new var end-to-end
- `bun run secrets:pull [--tier=local|staging|production]` — hydrate `.env.local` files
- `bun run secrets:push [--tier=...] [--dry-run]` — upload local values to the provider
- `bun run secrets:audit [--staged]` — find undeclared `process.env.*`
- `bun run secrets:generate [--check]` — regenerate templates from manifest
- `bun run secrets:switch <env|doppler>` — change active provider
- `bun run doppler:bootstrap [--project PREFIX] [--tier dev|stg|prd] [--dry-run] [--overwrite]` — scaffold the Common + per-service Doppler projects/configs/placeholders from the manifest
- `bun run secrets:railway-plan [--project PREFIX]` — print the Doppler-project → Railway-service wiring map (for Doppler's native Railway integration)
- `bun run railway:sync [--apply] [--remove-unmanaged]` — roll manifest up to Railway (the non-Doppler / provider-neutral path)
