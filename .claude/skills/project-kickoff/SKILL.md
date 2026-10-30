---
name: project-kickoff
description: Start a new website, dashboard, app or AI project from this starter, on the user's own computer. Asks a few questions (name, project type, pages, design source), records the answers in PROJECT.md, runs init, removes what the project doesn't need and gets a local preview running. No accounts or keys. Use when the user says "start", "kickoff", "/project-kickoff", "set up a new project" or "start a new site", and always before any other work when PROJECT.md doesn't exist yet. Publishing questions (domains, email, analytics, hosting) belong to /go-live, not here.
---

# Project kickoff

Get from an empty folder to a site the user can see in their browser, fast. The user is not an engineer: you run every command, explain in plain words, and never ask them to open a terminal unless a step can't be done any other way.

**Local first.** This stage needs no GitHub, Doppler, Railway, PostHog, Resend or Cloudflare account. Every service runs on its built-in local stand-in (analytics and email go to the log, uploads to a folder, jobs run straight away). Those accounts get set up by `/go-live` once the user is happy with what they see. Don't ask about them now.

## 0. Check the computer

The user is on a Mac, using the Claude desktop app. Check quietly and only mention what's missing:

- **Bun**: `bun --version`. If missing, ask before installing: `curl -fsSL https://bun.sh/install | bash`, then use `~/.bun/bin/bun` for the rest of the session.
- **Git**: `git --version`. If macOS asks to install the Command Line Tools, tell the user to click **Install** and wait for it to finish.
- **Docker**: only needed for a project with a database (dashboard, app or AI app). Check later, in step 5.

If the folder has no `node_modules`, run `bun install`.

If the folder isn't a git repository yet (for example it came from a ZIP download), run `git init -b main` and make a first commit of the untouched starter. Commits stay on this computer; nothing goes to GitHub until the user asks to save it there.

## 1. Ask the questions

Ask in one go, as a short numbered list with the default shown, so the user can answer "defaults except 3". Skip anything they've already told you.

1. **Name** (lowercase, hyphens) and one line on what it is and who it's for.
2. **Type**
   - **Simple website**: a handful of pages, maybe a contact form. No database, no login. *(default)*
   - **Website with editable content**: pages someone non-technical updates (blog, news, team). Adds Payload CMS, which needs a database.
   - **Dashboard or app**: people log in and work with data. Adds a database, login and the admin app.
   - **AI app**: a dashboard or app that calls an AI model. Same as above; the AI module is added when the first AI feature is built (see step 6).
3. **Pages** (websites) or **main screens** (dashboards and apps), roughly. For example: Home, About, Services, Contact.
4. **Design source**: none yet (clean shadcn/ui defaults plus a colour and font pass), the client's brand (logo, colours, fonts) or a Figma link. Ask for the logo, favicon and fonts if they have them.
5. **Dashboards, apps and AI apps only**: how people log in (email code, the starter default; password; or Google), and any roles beyond user and admin.

That's all. Domains, email sending, analytics, payments setup, accounts and hosting are `/go-live` questions.

## 2. Record the answers

Copy `docs/templates/PROJECT.md` to `PROJECT.md` at the repo root and fill in what's known. Set **Stage** to **Local**. Leave the go-live sections as they are; `/go-live` fills them in. Anything unknown goes under **Open questions**, never guessed.

## 3. Run init

```bash
bun run init --name <name> --systems <list> --secrets none --yes
```

- Always: `analytics,flags,observability,email`. They cost nothing locally.
- Website with editable content: add `cms`.
- Dashboard, app or AI app: add `admin`.
- `--secrets none` keeps settings in a local `.env` for now. `/go-live` switches to Doppler.

Init renames the packages, so run `bun install` again straight after it.

## 4. Remove what isn't needed

Tell the user in one or two plain sentences what you're about to remove and why, and go ahead unless they object.

**Simple website**
- Delete `apps/admin`, `apps/cms` and `apps/worker`, and their e2e specs (`e2e/admin.spec.ts`, `e2e/cms.spec.ts`).
- In `apps/web`, delete the login screens and logged-in area: `src/app/register`, `src/app/login`, `src/app/dashboard`, `src/app/api/auth`, `src/app/api/dev/latest-otp`, `src/proxy.ts`, `src/components/user-nav.tsx`, `src/components/logout-button.tsx`, and `e2e/auth.spec.ts` and `e2e/unauthenticated.spec.ts`. The starter home page links to these screens; step 6 replaces it.
- `src/app/feedback` is the pattern for a form (validate, track, send). If the site has a contact form, turn it into that form: drop the database save and the login guard, send the message with the Email service, and add Cloudflare Turnstile at `/go-live`. Otherwise delete it, `src/lib/feedback-job.ts` and `e2e/feedback.spec.ts`.
- Keep `packages/db` and `packages/auth`; nothing runs them, and a later feature may need them.

**Website with editable content**: as above, but keep `apps/cms`.

**Dashboard, app or AI app**
- Keep `apps/admin`. Delete `apps/cms` (unless they also want editable content) and `apps/worker` (work runs inline until it needs to move).

Then update `railway.project.json` to list only the services that remain, and run `bun run type-check`, `bun run test` and `bun run build`. Fix anything the removals broke.

## 5. Start the preview

**Simple website**: no `.env`, no database. Start the site in the background with `bun run dev` and tell the user to open **http://localhost:3000** in their browser. The page reloads by itself as you make changes.

**Anything with a database** (editable content, dashboard, app, AI app):
- Check Docker: `docker info`. If it's missing, ask the user to install **Docker Desktop** from docker.com and open it once (it needs to be running). This is the only install they do themselves.
- Run `bun run kickoff`. It starts a local Postgres, writes `.env`, runs the migrations and seeds test data.
- Start `bun run dev` in the background. Tell the user: site at **http://localhost:3000**, admin at **http://localhost:3001**, CMS at **http://localhost:3002** (whichever exist). Login codes appear in the log during local development; read them out when the user needs one.

Commit locally: `git add` the changed files by name, then commit (for example `chore: kickoff <name>`).

## 6. Build the first pass

Replace the starter's placeholder home page with the project's pages or screens, using the design source. Then show the user and iterate. Commit locally after each round the user is happy with, so any change can be undone.

- Page and component text goes in `packages/copy`; content a non-developer will edit goes in Payload.
- **AI app**: when the first AI feature is built, add an AI module following `docs/adding-a-provider.md` (an Effect service in a shared package with a local stand-in that returns canned answers, so the app still runs without a key), and record it in `PROJECT.md`.
- **Payments**: the starter has no Stripe module. When payments are needed, add one the same way, with a stand-in for local use.

## 7. Report

Keep it short and non-technical:
- What's running and the link to open.
- What was removed.
- What happens next: keep building and reviewing locally. Say **"save to GitHub"** for a backup or to share the code. Say **`/go-live`** when it's ready to publish; that's when domains, email, analytics and hosting get set up.
