# PROJECT.md

Filled in by `/project-kickoff`. Claude reads this before any work in this repo, and the launch skills use it to decide which checks apply. Keep it current: when a decision changes, change it here.

## What it is

- **Name:**
- **One line:** what it is, and who it's for
- **Type:** Website / Dashboard or app / Both
- **Client / owner:**

## Stack decisions

| Area | Decision | Notes |
|---|---|---|
| Database | Postgres + Prisma: yes | Always on |
| Login | None / Better Auth (magic link, password, Google) | Roles: |
| CMS | None / Payload | Who edits: |
| Payments | None / Stripe one-off / Stripe subscriptions | |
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
