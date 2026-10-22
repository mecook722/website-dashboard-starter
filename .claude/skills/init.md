---
name: init
description: Initialize a new project from the starter repo. Runs the identity wizard (renames "starter" to the project name across all config, packages, and source files), selects optional systems, and configures the secret manager. Use when someone clones the repo for the first time, asks "how do I set this up", or wants to rename the starter. Also use when they ask what was configured.
---

# Init Skill

## Purpose

Guide a developer through first-time project setup after cloning the starter repo.
The wizard renames everything from "starter" to their project name, selects which optional systems to enable, and records those choices in `.initialized`.

## When to use

- Someone just cloned the repo and says "how do I set this up" or "let's initialize"
- `.initialized` does not exist
- The user asks what systems are enabled or what the project is named

## When to skip

- `.initialized` exists and the user hasn't asked to re-initialize
- The user is asking about a specific feature (use `/feature-intake` instead)

## Step 1: Check state

```bash
test -f .initialized && cat .initialized
```

If `.initialized` exists, read it and report:
- Project name and scope
- Enabled systems
- Secret manager choice
- When initialized

Then offer next steps:
- `bun run kickoff` if they haven't started the app yet
- `/product-frame` to describe what they're building
- `/feature-intake` to start on a feature

## Step 2: If not initialized — run the wizard

Interactive (needs a real terminal — the TUI hangs without one):
```bash
bun run init
```

Non-interactive — **an agent can drive this directly** (flags skip the TUI; a TTY guard fails with
usage instead of hanging):
```bash
bun run init --name <name> --scope @<name> --systems email,storage --secrets none --yes
bun run init --name <name> --dry-run   # preview every file it would change, write nothing
bun run init --verify                  # report any starter references the rename missed (CI-friendly)
```

It handles:
1. Project name (renames all "starter" references)
2. Package scope (renames all `@repo/` imports)
3. Optional systems selection (analytics, flags, observability, email, storage, jobs, cms, admin)
4. Secret manager choice (env / Doppler)
5. Applies the changes — a **data-driven rename across the whole curated fileset** (root scripts, all
   `railway.json`, docker-compose, etc.), guarded by `init --verify` — and writes `.initialized`

## Step 3: After the wizard completes

The user still needs to:
```bash
bun install        # workspace names changed — lockfile needs regeneration
bun run kickoff    # set up Postgres, .env, run migrations
bun run dev        # start all apps
```

Cloudflare Tunnel is an optional advanced flag — not part of the wizard. If the user wants a shareable dev URL:
```bash
bun run kickoff --tunnel   # requires cloudflared to be installed
```

## Step 4: If the user prefers guidance over running the script

Walk them through the same questions conversationally:
1. "What do you want to call this project?"
2. "Which optional systems do you need?" (show the list)
3. "Which secret manager are you using?"

Then run `bun run init` at the end, or offer to run it directly.

## What the wizard changes

| File / Area | What changes |
|---|---|
| `package.json` (root) | `"name": "starter-repo"` → project name |
| All `packages/*/package.json` | `@repo/` → `@scope/` in name and deps |
| All `apps/*/package.json` | same |
| All `.ts`/`.tsx` source files | `from "@repo/` → `from "@scope/` |
| `docker-compose.yml` | container names, Postgres user/db/password |
| `wrangler.toml` | worker, bucket, queue names |
| `scripts/kickoff.sh` | `PG_DB`, container names, bucket/queue names |
| `CLAUDE.md` | `starter-repo` text references |
| `packages/secrets/` | repo root detection |
| Docs | `starter-repo` text |

## System notes

Optional systems chosen in the wizard are recorded in `.initialized` **and activated by `kickoff`** — it reads the marker and turns on the matching local services (`email`→Mailpit, `storage`→MinIO, `jobs`→Redis). The PostHog-backed trio (analytics/flags/observability) prints a "set `POSTHOG_KEY` to activate" note since there's no local emulator. All packages remain present regardless of selection; unselected ones degrade gracefully to their fallback layer when env vars are absent.

Core mode always works regardless of which systems are selected — see `docs/core-vs-integrated.md`.
