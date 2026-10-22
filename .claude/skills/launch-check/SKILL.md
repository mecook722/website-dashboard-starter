---
name: launch-check
description: Run the website launch checklist (SEO, GEO, accessibility, forms, PostHog events, cookies and legal, performance, security) and report what passes and fails. Use when the user says "run the launch check" or "/launch-check", before pushing a website to production (unless the changes are content-only), or when they agree to run it before a staging push. Not for everyday page builds, design changes or content edits.
---

# Launch check

Go through every item in [checklist.md](checklist.md) for the current website project and report the result. Don't fix anything until the user has seen the report.

## 1. Set the scope
- Work out the target: local build, staging/preview URL or live domain. If it isn't clear, ask the user.
- Skip section 13 (Day after) unless the site is already live and the user asks for it.
- Note anything that obviously doesn't apply (for example: no forms, not multilingual, not a rebuild) so it can be marked N/A.

## 2. Check, automating what you can
Prefer real evidence over reading code. Useful checks:
- **Code review:** grep the source for titles, meta descriptions, canonical tags, OG tags, alt text, `noindex`, `href="#"`, lorem ipsum, localhost/staging URLs, exposed keys, and PostHog `capture(` calls against the event list.
- **Files:** `robots.txt`, `sitemap.xml`, `llms.txt`, `site.webmanifest`, favicon set, the 404 page, legal pages.
- **HTTP (deployed URLs):** `curl -sI` for HTTPS and HSTS redirects, www/non-www, security headers and compression. Fetch robots.txt and the sitemap.
- **Lighthouse:** `npx lighthouse <url> --form-factor=mobile --quiet --output=json` (mobile first).
- **Links:** `npx linkinator <url> --recurse`.
- **Browser:** use the built-in browser to check the console, network requests, consent behaviour (no tracking requests before accepting), keyboard navigation, the form states, and widths of 320, 768 and 1440.
- **PostHog:** if the PostHog tools are available, confirm events are arriving with the right properties. Never submit real forms, or forms that send email, without asking first.

Items that need a human (screen-reader pass, real-device test, real inbox, image copyright) are marked **Manual**. Don't guess at them.

## 3. Report
Start with a one-line verdict: **Ready to launch**, or **Not ready: X blockers**.

Then, by section, list each item as:
- ❌ **Fail:** what's wrong, where (`file:line` or URL), and the fix
- ⚠️ **Manual:** what the user needs to check themselves
- ✅ **Pass** (collapse passes into a count per section unless they're worth noting)
- ➖ **N/A:** with the reason

Order the failures by severity: launch blockers first (noindex left on, broken forms, a form without Turnstile, robots `Disallow: /`, tracking before consent, missing legal pages), then everything else.

Finish by asking which failures to fix.
