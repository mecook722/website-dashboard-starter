# PROJECT.md

Started by `/project-kickoff` and completed by `/go-live`. Claude reads this before any work in this repo, and the launch skills use it to decide which checks apply. Keep it current: when a decision changes, change it here.

## What it is

- **Name:**
- **One line:** what it is, and who it's for
- **Type:** Simple website / Website with editable content / Dashboard or app / AI app
- **Stage:** Local / On GitHub / Going live / Live
- **Pages or main screens:**
- **Client / owner:**

## Stack decisions

Kickoff decides the first rows (database, login, CMS, design). The rest are filled in at `/go-live`; until then every service runs on its local stand-in.

| Area | Decision | Notes |
|---|---|---|
| Database | None / Postgres + Prisma | Websites without editable content don't need one |
| Login | None / Better Auth (magic link, password, Google) | Roles: |
| CMS | None / Payload | Who edits: |
| Payments | None / Stripe one-off / Stripe subscriptions | |
| AI | None / AI module (provider: ) | AI apps only |
| Design source | shadcn defaults / client brand tokens / Figma | Link: |
| Email | Resend + React Email | Sends: · From: |
| File uploads | None / Cloudflare R2 | |
| Background jobs | Inline / worker + Redis | |
| Analytics | PostHog (EU / US) | Also GA4? |
| Secrets | Doppler | Projects: `<name>-common` + one per app |
| Hosting | Railway | Workspace: |
| Spam protection | Cloudflare Turnstile on every public form | |

## Apps in this repo

- [ ] `apps/web` (always)
- [ ] `apps/admin`
- [ ] `apps/cms`
- [ ] `apps/worker`

## Domains and environments

| Environment | URL | Doppler config | Railway environment |
|---|---|---|---|
| Local | http://localhost:3000 | `dev` | n/a |
| Staging | | `stg` | staging |
| Production | | `prd` | production |

- **DNS managed in:**
- **Replacing an existing site?** No / Yes: where it's hosted now, and whether old URLs need 301 redirects

## Accounts

| Service | Owner (us / client) | Account or workspace |
|---|---|---|
| GitHub | | |
| Railway | | |
| Doppler | | |
| PostHog | | |
| Resend | | |
| Stripe | | |
| Cloudflare | | |
| Domain registrar | | |

## Brand assets

- [ ] Logo (SVG + PNG)
- [ ] Favicon
- [ ] Fonts, with web licences
- [ ] Colours / design tokens

## Open questions

-
