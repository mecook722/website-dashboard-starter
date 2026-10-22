# Hardening narrative

> **Archived template-development record** — how the template itself was hardened. Useful as
> provenance for the template's own contributors; not needed to build a product *on* the template.

This is the retrospective companion to [`starter-repo-hardening-plan.md`](starter-repo-hardening-plan.md)
(the *plan*) — what actually shipped, and why. If the plan is "here's what's wrong and what we'll
do," this is "here's what we did and where it landed."

## The contract being hardened

The North Star is simple to state and easy to violate: **everything the starter advertises should be
real — proven by a test, or explicitly labelled a recipe.** Core mode (Next.js + Postgres + Prisma +
Better Auth) must keep working on its own; every optional integration degrades to a graceful fallback;
and — because this is an *AI* starter repo — an agent should be able to drive setup end to end.

The work below moved the repo from "advertised" toward "advertised = proven."

## The arc

### Foundation (P0–P2) — PRs #1–4

- **#1 — Changelog + self-update mechanism.** A detached clone stops receiving upstream changes, so
  there has to be a catch-up channel: `CHANGELOG.md` + a machine-readable `changelog/manifest.json`
  (each entry carries an **Adopt** note), enforced by a `changelog:check` drift gate in `check:ci`.
- **#2 — Core-mode placeholder safety.** `isActiveValue`/`firstActiveValue` gate every provider
  factory, so copying `.env.example` (full of `changeme-*` placeholders) into `.env` can never
  accidentally activate a production layer.
- **#3 — Quality gates made real.** A dead `test:e2e` turbo task meant CI never ran Playwright; four
  packages had no `type-check`. Now a Postgres-backed e2e job runs the specs, every package
  type-checks, and the Node policy is unified to 24.
- **#4 — Auth cluster.** The admin app was advertised as internal but its routes were public; shared
  `getSession`/`requireSession` moved to `@repo/auth/session`, the admin is guarded, and the browser
  auth client lost its `localhost` fallback.

### The provider honesty pass — PRs #5–8

Each provider went from "advertised" to "real, with a proven local path."

- **#5 — Email.** `kickoff --email` was routing a fake `RESEND_API_KEY=local-mailpit` to the *real*
  Resend API. Added `SmtpEmailLive` (nodemailer); precedence is now `SMTP_URL` → Resend → Console,
  so `--email` delivers to Mailpit.
- **#6 — Storage.** The "R2" layer was already the S3 SDK, so it was generalized with an
  `S3_ENDPOINT`/path-style override and a MinIO docker profile (`--minio`) — real S3 round-trips
  locally, not just the filesystem fallback.
- **#7 — Jobs.** The Cloudflare Queue layer had a producer but **no consumer** — enqueued jobs went
  nowhere. Added `BullMQRedisJobsLive` + a worker consumer + a shared Valibot job registry; Cloudflare
  Queues became a [recipe](../recipes/cloudflare-queues.md).
- **#8 — Observability.** **This is where we deviated from the plan:** the original standard named
  GlitchTip, but we shipped **PostHog observability using the Sentry SDK** (`@sentry/nextjs` captures
  exceptions, `posthog.sentryIntegration` forwards them to PostHog). There is no GlitchTip in the
  codebase. Console stays the Core fallback.

### Setup ergonomics — PRs #9–10

Surfaced by watching a real setup: the repo fought the agent meant to drive it.

- **#9 — init, made honest and agent-drivable.** The rename was a hand-maintained list of exact
  strings, so it silently missed things (root `--filter @repo/*`, all `railway.json`, `.css` imports,
  new infra). It's now two data-driven substitutions over a curated fileset, with a **CI drift guard**
  (`init --verify`) so the gap can't reopen, plus `--dry-run`/`--verify`/non-interactive flags/a TTY
  guard. CLAUDE.md sanctions `bun run init` as the expected one-time rename.
- **#10 — init selection activates; `bun run doctor`.** The wizard's system selection now actually
  toggles kickoff's services. `doctor` catches the Rosetta/`doppler run` trap that breaks native
  modules.

### CMS — PRs #11–13

`apps/cms` went from a placeholder the README called a "Payload CMS app" to a real, boot-proven one.

- **#11 — Scaffold + boot.** Payload 3 embedded in Next 16, isolated from Prisma via
  `postgresAdapter({ schemaName: "payload" })` — two migration systems, one `DATABASE_URL`, no
  collisions. The compat unknown (Payload 3 / Next 16 / React 19) was the de-risk; it cleared.
- **#12 — Content model + web consumption.** A `Pages` collection (editor-owned content, the
  counterpart to `packages/copy`) and `getCmsPage` — a graceful-degradation read so `apps/web` never
  hard-requires the CMS.
- **#13 — R2 media + the boot proof.** Media uploads route through R2 (gated), and an **e2e that
  passes in CI** navigates to `/admin` and confirms Payload boots against real Postgres.

## Decisions worth remembering

- **Effect is a boundary pattern, not the app runtime.** It types the service/layer/fallback seams and
  the worker jobs; Bun and Next own execution. (See `docs/architecture.md`.)
- **Observability = PostHog via the Sentry SDK**, not a separate GlitchTip/Sentry backend-of-record.
- **Jobs default to BullMQ/Redis**; Cloudflare Queues are a recipe (they need a Cloudflare Worker
  consumer).
- **Storage local = MinIO** (real S3), not a Wrangler-only path.

## Recipes and what's still open

- **Cloudflare Queues** — selectable, documented as a [recipe](../recipes/cloudflare-queues.md).
- **Railway sync** — still pre-alpha; the dry-run rollup exists, the value source + gated apply are
  the remaining work.
