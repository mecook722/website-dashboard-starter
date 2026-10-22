---
name: pre-launch-check
description: Run the website launch checklist against a staging or preview site that isn't live yet, and report what passes and fails. Same checks as launch-check, but items that only work once the site is on its real domain are checked against the production config instead or deferred to launch day, rather than failing. Use when the user says "run the pre-launch check" or "/pre-launch-check", or wants the launch checklist run on a staging, preview or local build before go-live. For a site that's already live, use launch-check instead.
---

# Pre-launch check

Go through every item in the launch checklist, [../launch-check/checklist.md](../launch-check/checklist.md), against the **staging site**, and report the result. It's the same checklist as `launch-check`, so the two never drift apart. This file only changes how each item is judged when the site isn't live yet. Don't fix anything until the user has seen the report.

## 1. Set the scope
- Work out three things. If any isn't clear from the project (env files, hosting config, README), ask the user:
  - **Staging URL** (or local production build) to test against
  - **Production domain** the site will launch on
  - **How production config differs**: env vars, build flags or host settings that switch off noindex, swap the PostHog key, change the site URL, etc.
- If staging is behind a password or Vercel/Netlify protection, don't enter the password. Ask the user to sign in in the built-in browser themselves, or to give a protection-bypass header/token for `curl` and Lighthouse. Or run a local production build (`npm run build` + preview on localhost) for the code and Lighthouse checks.
- Skip section 13 (Day after) completely.
- Mark anything that obviously doesn't apply (no forms, not multilingual, not a rebuild) as N/A.

## 2. Check, automating what you can
Use the same methods as `launch-check` (code grep, files, `curl -sI`, Lighthouse mobile, linkinator, built-in browser, PostHog), pointed at the staging URL. Never submit real forms, or forms that send email, without asking first.

Then apply these staging rules. Anything not listed here is judged exactly as in `launch-check`: content, forms, accessibility, images, structured data, meta/OG tags, legal pages, cookie banner, consent behaviour, performance, console errors, responsive and cross-browser checks all have to pass on staging.

### Staging-expected: check it's right on staging *and* right for production
These are supposed to differ on staging. Fail only if staging is exposed, or if the production path would still ship the staging behaviour.
- **robots.txt `Disallow: /` and noindex (5):** pass if staging blocks indexing (robots, `X-Robots-Tag` or meta noindex, or password protection), **and** the code/config shows production will serve an indexable robots.txt with a sitemap line and no noindex. Fail if staging is indexable, or noindex/`Disallow: /` is hard-coded rather than env-driven.
- **Staging protected (5):** this one must pass on staging.
- **Canonical, sitemap URLs, OG `og:url`/`og:image`, JSON-LD `url`/`@id`, hreflang, `llms.txt` URLs (5, 6, 7):** must already use the **production domain**, or come from a site-URL env var whose production value is the production domain. Fail if they point at the staging host or localhost in a way that will ship.
- **PostHog project key and host (8a):** staging may use a dev/test project. Pass if the production env var is set to the production project key and correct region host (check the host's env settings, e.g. Railway/Vercel, if available). Run every event check in whichever project staging reports to.
- **Cloudflare Turnstile (2):** every form must have the widget and server-side Siteverify verification on staging; a missing widget or missing verification is a fail. Staging may use Turnstile's test keys. Pass if the production env vars hold the real site key and secret, and the production domain is in the widget's hostname list (check in Cloudflare if available, otherwise mark ⚠️ Manual).
- **Network tab: no staging/localhost requests (12):** requests to the staging host itself are fine. Fail only on **hard-coded** staging or localhost URLs in source or built output that will still be there in production.
- **Analytics real-time and conversion events (8):** test on staging against whatever property staging uses; note if production uses a different property that will need a quick re-check on launch day.
- **Lighthouse (10):** run on staging, but note scores can differ behind password protection or without the production CDN. Treat a fail as a real fail.
- **HTTPS/HSTS and security headers (11):** check what staging serves. If staging is on a different host (e.g. `*.up.railway.app`) than production will be, confirm the headers are set in the app/config, not only at a host that staging doesn't use.
- **No secrets in client code; env vars set in production (11):** check source and build output, and the production environment's variable list if the host tools are available.

- **Stripe (15):** staging must use test-mode keys. Pass if the production config expects live keys and a live webhook secret. The real purchase and refund is deferred to launch day.
- **Admin account and backups (15):** check the production database has backups switched on now; creating the production admin can wait for launch day.

### Deferred to launch day: don't check, don't fail
These can only be done once the real domain is live. List them in a launch-day to-do at the end of the report, not as failures:
- 301 redirect map **working** (5). Do check now that the redirect map *exists* in config and covers every old URL; that part counts.
- Search Console domain property and sitemap submitted, Bing Webmaster Tools, IndexNow, Google Business Profile (5)
- www / non-www and http → https single-hop 301s on the production domain (11). Check the redirect config exists now.
- DNS TTLs lowered before cutover (11, migrations only). Remind the user now if it's a migration, as it has to happen *before* launch day.
- Uptime monitoring pointed at the production domain (11)
- SPF/DKIM/DMARC, if the sending domain isn't set up yet (2). If it is already, check it now.
- Facebook Sharing Debugger / LinkedIn Post Inspector on production URLs (7). Check the tags themselves now.
- One real purchase end to end on production, then refunded (15)
- Day-after section (13), all of it

## 3. Report
Start with a one-line verdict: **Ready to launch**, or **Not ready: X blockers**, then how many launch-day items are deferred.

Then, by section, list each item as:
- ❌ **Fail:** what's wrong, where (`file:line` or URL), and the fix
- ⚠️ **Manual:** what the user needs to check themselves
- 🟡 **Staging-expected:** what's different on staging and what you confirmed about production (only call these out individually if something looks off; otherwise one line per section)
- ✅ **Pass** (collapse passes into a count per section unless they're worth noting)
- ➖ **N/A:** with the reason

Order the failures by severity: launch blockers first (production config would ship noindex or `Disallow: /`, staging indexable, URLs pointing at staging, wrong PostHog key in production, broken forms, a form without Turnstile, tracking before consent, missing legal pages), then everything else.

End with a **Launch-day to-do** list of the deferred items, and a reminder to run `/launch-check` on the live domain after go-live.

Finish by asking which failures to fix.
