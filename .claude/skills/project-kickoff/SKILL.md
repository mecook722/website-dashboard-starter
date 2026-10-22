---
name: project-kickoff
description: Start a new website, dashboard or app from this starter. Asks the setup questions (project type, database, login, CMS, payments, design source, email, analytics, hosting), records the answers in PROJECT.md, runs init with the right systems, removes what isn't needed, and lists the accounts and keys still to set up. Use when the user says "kickoff", "/project-kickoff", "set up a new project" or "start a new site", and always before any other work when PROJECT.md doesn't exist yet.
---

# Project kickoff

Every project starts here, so every project is set up the same way and nothing gets bolted on later. Decide everything now; install only what the answers call for. Don't write feature code during kickoff.

## 1. Ask the questions

Ask them in one go, as a short numbered list with the default shown for each, so the user can answer "defaults except 4 and 6". Skip anything they've already told you.

1. **Project name** (lowercase, hyphens) and a one-line description of what it is and who it's for.
2. **Project type**
   - **Website**: marketing or content site. Default: Payload CMS on, no login, no admin app, no worker.
   - **Dashboard / app**: people log in. Default: Better Auth, admin app on, CMS off.
   - **Both**: a public site plus a logged-in area.
3. **Does it store data?** Form submissions, users, records. Default **yes** (Postgres + Prisma). Postgres is always there anyway; this decides whether we design tables now.
4. **Do users log in?** Default from the type. If yes: magic link / OTP (the starter default), password, or Google sign-in? Roles needed beyond user/admin?
5. **Will non-developers edit content?** Yes → Payload CMS. Note that Payload has its own admin login and its own tables (`payload` schema), separate from Better Auth.
6. **Payments?** None, one-off (Stripe Checkout) or subscriptions (Stripe Billing + customer portal). The starter has no Stripe module yet, so if yes, add one following `docs/adding-a-provider.md` (Effect service + noop fallback, keys in Doppler), and note it in PROJECT.md.
7. **Design source**
   - None yet → shadcn/ui defaults plus a colour and font pass.
   - Client brand or design system → map their tokens (colours, type, radius) into the shadcn theme variables in `packages/ui/src/styles/globals.css`. Don't add a second component library.
   - Figma file → get the link and pull the tokens from it.
   Ask for the brand assets: logo (SVG + PNG), favicon, fonts and their licences.
8. **Email**: what will it send (contact form notifications, login links, receipts, newsletters)? Sending domain (for example `updates.client.com`) and the from address. Resend + React Email is always the stack.
9. **Files and uploads?** Yes → Cloudflare R2 storage. No → leave it off.
10. **Background jobs?** Scheduled tasks, slow work, retries → worker app + Redis. Default **no**; work runs inline until it needs to move.
11. **Domains**: the production domain, who manages its DNS (Cloudflare or other), and the staging address. Is it replacing an existing site? If so, where is the old site hosted, as old URLs will need 301 redirects.
12. **Accounts**: who owns the Railway workspace, Doppler workspace, PostHog project (EU or US), Resend account, Stripe account and Cloudflare account. The client's, or ours?

These are always on and aren't questions: Next.js + TypeScript, shadcn/ui + Tailwind, **Doppler** for secrets, **PostHog** for analytics and error tracking, **Resend + React Email**, **Railway** for hosting, Cloudflare Turnstile on every public form, and the cookie consent banner.

## 2. Record the answers

Copy `docs/templates/PROJECT.md` to `PROJECT.md` at the repo root and fill it in from the answers. Anything unknown goes in its **Open questions** section, never guessed.

Copy `docs/templates/LAUNCH-PLAN.md` to `docs/LAUNCH-PLAN.md`, replace the placeholders with the project's domains and accounts, and mark items N/A that don't apply (for example the Stripe steps when there are no payments, or the redirect map when it isn't a rebuild).

## 3. Run init

Run init non-interactively with the systems the answers call for:

```bash
bun run init --name <name> --systems <list> --secrets doppler --yes
```

Systems: `analytics,flags,observability` always; `email` always; `cms` if content editing; `admin` if dashboard/app or both; `storage` if uploads; `jobs` if background jobs.

## 4. Remove what isn't needed

Only after the user confirms the list of removals:
- No CMS → delete `apps/cms`, its `railway.json` service and its e2e spec, and remove `CMS_URL`/`PAYLOAD_*` from the env schema with `bun run secrets:declare` tooling (or by editing `packages/config/src/env.ts`, then `bun run secrets:generate`).
- No admin → delete `apps/admin` and its e2e spec.
- No jobs → delete `apps/worker`. Keep `packages/jobs`: it runs inline and costs nothing.
- Website with no login → keep `packages/auth` (the CMS and future features may need it), but remove the public `register`, `login` and `dashboard` routes from `apps/web`.
- Update `railway.project.json` to list only the services that remain.

Then run `bun run type-check`, `bun run test` and `bun run build` and fix anything the removals broke.

## 4a. Add the website basics the starter doesn't ship yet

The launch checklist expects these, so build them now rather than in launch week. Declare every new variable with `bun run secrets:declare`.
- `NEXT_PUBLIC_SITE_URL`, used for canonical URLs, the sitemap, OG tags and JSON-LD.
- A noindex switch, `NEXT_PUBLIC_NOINDEX`: when set, `robots.txt` disallows everything and pages send `noindex`. Staging sets it; production doesn't.
- `app/robots.ts` and `app/sitemap.ts`, default metadata (title template, description, OG and Twitter tags, a 1200×630 share image), favicons, and a styled 404.
- Cloudflare Turnstile on every public form, verified server-side (widget plus Siteverify), with the keys declared as variables.
- Payments: the Stripe module from step 1.

Ask before starting this step if the user only wants the bare setup today.

## 5. Set up the services

Use the `use-railway` skill for Railway. Ask before creating anything in an account.
- **Doppler**: run `bun run doppler:bootstrap`. It creates a `<name>-common` project for shared values plus one `<name>-<app>` project per app, each with `dev`, `stg` and `prd` configs and `REPLACE_ME` placeholders (see `docs/secrets.md`). Then `bun run secrets:railway-plan` prints which Doppler project syncs to which Railway service. Values go into Doppler, never straight into Railway.
- **Railway**: one project with a staging and a production environment; a service per remaining app, plus Postgres (daily backups on). Staging sets `NEXT_PUBLIC_NOINDEX=1` until launch.
- **PostHog**: a project for production and use a dev/test project for `dev`/`stg`, so test traffic never lands in production numbers.
- **Resend**: add the sending domain now (DNS records take time). Don't change DNS without the user's go-ahead.
- **Stripe** (if payments): test-mode keys in `dev` and `stg`; live keys go in `prd` only on launch day.

## 6. Report

Finish with:
- What was set up, and what was removed.
- A **Still needed** list: every account, key and asset the user has to provide, with who owns it.
- The next steps: `/product-frame` to write the product brief, then `/feature-intake` per feature. Before launch, `/pre-launch-check` on staging; after go-live, `/launch-check` on the live domain.
