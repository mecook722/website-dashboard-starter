---
name: go-live
description: Take a project that has been built and reviewed locally and set up everything it needs to publish (GitHub, Doppler, Railway, PostHog, Resend, Cloudflare Turnstile, domains), up to a working staging site and the pre-launch check. Use when the user says "go live", "/go-live", "publish", "put it online", "set up hosting" or "set up staging".
---

# Go live

Kickoff deliberately skipped every account and key so the user could see and shape the site quickly on their own computer. This skill does that deferred setup, once the user is happy with what they've seen locally. It ends at a staging site that passes `/pre-launch-check`; the launch itself follows `docs/LAUNCH-PLAN.md`.

Read `PROJECT.md` first. Ask before creating anything in an account, and never ask the user to paste keys or passwords into the chat: they go into Doppler. Don't change DNS without the user's go-ahead.

## 1. Make sure it's on GitHub

If `git remote -v` shows no `origin`, run the `save-to-github` skill first. Railway deploys from GitHub.

## 2. Ask the publishing questions

Ask in one go, as a short numbered list with the default shown. Skip what `PROJECT.md` already answers.

1. **Domain**: the production domain, who manages its DNS (Cloudflare or other), and the staging address (default: the Railway-provided URL).
2. **Replacing an existing site?** If so, where is the old site hosted? Its old URLs will need 301 redirects.
3. **Email**: what the site sends (contact form notifications, login codes, receipts), the sending domain (for example `updates.client.com`) and the from address.
4. **Analytics**: PostHog EU or US? Is Google Analytics also wanted?
5. **Payments** (only if the project takes money): one-off (Stripe Checkout) or subscriptions (Stripe Billing)?
6. **Accounts**: for each of Railway, Doppler, PostHog, Resend, Cloudflare and Stripe (if used), is it the client's account or ours?

These are always on once live and aren't questions: Doppler for secrets, PostHog for analytics and error tracking, Resend + React Email, Railway hosting, Cloudflare Turnstile on every public form, and the cookie consent banner.

## 3. Record the answers

Fill in the remaining sections of `PROJECT.md` (stack decisions, domains, accounts) and set **Stage** to **Going live**. Copy `docs/templates/LAUNCH-PLAN.md` to `docs/LAUNCH-PLAN.md`, replace the placeholders with this project's domains and accounts, and mark what doesn't apply as N/A (for example Stripe steps with no payments, or the redirect map when it isn't a rebuild).

## 4. Make it launch-ready

The launch checklist expects these. Build them now, check them in the local preview, and declare every new variable with `bun run secrets:declare`.
- `NEXT_PUBLIC_SITE_URL`, for canonical URLs, the sitemap, OG tags and JSON-LD.
- A noindex switch, `NEXT_PUBLIC_NOINDEX`: when set, `robots.txt` disallows everything and pages send `noindex`. Staging sets it; production doesn't.
- `app/robots.ts` and `app/sitemap.ts`, default metadata (title template, description, OG and Twitter tags, a 1200×630 share image), favicons, and a styled 404.
- Cloudflare Turnstile on every public form, verified server-side (widget plus Siteverify), with the keys declared as variables. Cloudflare's test keys work locally.
- The cookie consent banner (`ConsentBanner` in `packages/ui`) showing on every page.
- Payments: the Stripe module, if the project takes money and it isn't built yet (`docs/adding-a-provider.md`, with a stand-in for local use).

Run `bun run type-check`, `bun run test` and `bun run build`, then commit and push.

## 5. Move settings into Doppler

- `bun run secrets:switch doppler`.
- `bun run doppler:bootstrap`. It creates a `<name>-common` project for shared values plus one `<name>-<app>` project per app, each with `dev`, `stg` and `prd` configs and `REPLACE_ME` placeholders (see `docs/secrets.md`).
- `bun run secrets:railway-plan` prints which Doppler project syncs to which Railway service.
- Walk the user through putting each key into Doppler. Values go into Doppler, never straight into Railway, and never into the chat.

## 6. Set up the services

Use the `use-railway` skill for Railway.
- **Railway**: one project with a staging and a production environment, and a service per app in `railway.project.json`. Add Postgres (daily backups on) only if the project has a database. Staging sets `NEXT_PUBLIC_NOINDEX=1` until launch.
- **PostHog**: a project for production and a dev/test project for `dev` and `stg`, so test traffic never lands in production numbers.
- **Resend**: add the sending domain now, because DNS records take time. Add the records only with the user's go-ahead.
- **Cloudflare Turnstile**: a widget with the staging and production hostnames.
- **Stripe** (if payments): test-mode keys in `dev` and `stg`; live keys go in `prd` only on launch day.

## 7. Staging and the checks

Deploy to staging and open it with the user on desktop and phone. Then run `/pre-launch-check` against staging and fix the blockers.

## 8. Report

- The staging link, and what was set up in which account.
- A **Still needed** list: every account, key, asset and DNS change the user still has to provide or approve, with who owns it.
- Next: launch by following `docs/LAUNCH-PLAN.md`, then `/launch-check` on the live domain. Set **Stage** in `PROJECT.md` to **Live** once that passes.
