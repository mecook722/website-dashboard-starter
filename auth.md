# Authentication

## Overview

Authentication is handled by [Better Auth](https://better-auth.com) configured in `packages/auth`.

## Server Configuration

`packages/auth/src/server.ts` — creates the auth instance with:
- Prisma adapter (PostgreSQL)
- **Passwordless authentication** — the **`emailOTP` plugin** is the sole credential (no
  email+password). `disableSignUp: false`, so verifying an OTP for a new email creates the account
  and signs in, in one call.
- 7-day sessions with 1-day refresh window

## Client Configuration

`packages/auth/src/client.ts` — exports React hooks and functions:
- `useSession()` — React hook for session state
- `signIn.emailOtp()` — passwordless OTP sign in (from the `emailOTPClient` plugin). Pass a `name`
  and it creates the account on a new email (first-time registration).
- `emailOtp.sendVerificationOtp()` / `emailOtp.verifyEmail()` — request + verify a code
- `signOut()` — end session

## Sign-in Methods (OTP only)

Authentication is **passwordless** — email OTP is the only method. Email is therefore on the path
for *every* login (not just sign-up), which is why a working email transport is a required setup
step, not an optional integration (see the setup guidance and `@repo/email`).

- **Login** (`apps/web/src/app/login/`, `apps/admin/src/app/login/`) is a Server Component per
  surface that validates the post-login `callbackURL` (server-side, via `safeRedirect`) and renders
  the shared client `OtpLoginForm` (`@repo/auth/otp-login-form`). OTP is a two-step flow (email →
  code). Admin renders it with `showRegisterLink={false}` — admins are promoted existing users, not
  signed up on admin.
- **Register** (`apps/web/src/app/register/page.tsx`) collects name + email, sends a code, and on
  verify calls `signIn.emailOtp({ email, otp, name })` — which creates the account with that name
  and opens a session in one step (no separate sign-up endpoint, no password).

### OTP delivery + local dev

OTP codes are sent through `@repo/email` (`sendVerificationOTP` → `sendOtpEmail`, using the
`OtpEmail` template). In Core mode there's no real transport, so email resolves to
**`DevInboxEmailLive`**, which:
- logs the email to the console, **and**
- persists it to the `DevEmail` table.

View captured codes at **`/dev/emails`** (Server Component, hard-gated to non-production via
`isDevToolsEnabled`). The dev-only **`GET /api/dev/latest-otp?email=`** returns the latest code for
an address (used by e2e). In production, codes are stored **hashed** (`storeOTP: "hashed"`) and the
dev inbox is never populated or reachable.

## Route Handler

`apps/web/src/app/api/auth/[...all]/route.ts` — Better Auth's catch-all handler. All auth API requests route through here.

## Server-Side Session Check

`apps/web/src/lib/auth-server.ts` re-exports `getSession` and `requireSession` from `@repo/auth/session` for server components:

```typescript
// Guard a protected route — redirects to /login when there's no session:
const session = await requireSession();

// Or read the session without redirecting:
const session = await getSession();
```

## Route Protection

Two layers, defense-in-depth:

1. **Edge proxy** — `apps/web/src/proxy.ts` and `apps/admin/src/proxy.ts` (Next.js 16 renamed
   `middleware.ts` → `proxy.ts`; this *is* the middleware). For matched routes it does a fast
   **presence** check on the session cookie and redirects to `/login` if it's missing. It runs at the
   edge (no DB) and checks presence only — never validity — via `hasSessionCookie` from
   `@repo/auth/cookies`, which knows **both** cookie names: Better Auth adds a `__Secure-` prefix under
   https, so a name-hardcoded check silently bounces valid production sessions back to `/login`.
2. **Layout guard** — `apps/web/src/app/dashboard/layout.tsx` and
   `apps/admin/src/app/(admin)/layout.tsx` call `requireSession()` / `requireAdmin()`, which validate
   the session server-side and redirect if it's invalid. **This is the authoritative gate.** Admin's
   `/login` deliberately lives *outside* the `(admin)` route group (under the bare root layout in
   `apps/admin/src/app/layout.tsx`), so the guard never runs for it — gating the login page itself
   would make it unreachable by the unauthenticated users it exists for.

The proxy is a fast bounce for logged-out users; the layout `requireSession()` is what actually
protects the route. `@repo/auth/cookies` is deliberately edge-safe (no server/Prisma imports) so the
proxy can import it.

### The layout guards renders — NOT route handlers or server actions

A layout guard only runs when a **page renders**. **Route handlers (`app/api/*/route.ts`) and server
actions do NOT execute parent layouts** — so a `requireAdmin()`/`requireSession()` call in a layout
does nothing for them. The edge proxy only checks cookie *presence*, so on its own it lets any
signed-in (non-admin) user reach an admin API route or action. Each one must authorize itself:

- **Layouts / page Server Components** → `requireAdmin()` / `requireSession()` (they redirect).
- **Route handlers / server actions** → `getAdminSession()` (returns the session or `null`; you
  return a `403` / typed error). Treat every action and route handler as a public endpoint.

The admin app is the reference: `apps/admin/src/lib/auth.ts` wraps both guards, and
`app/(admin)/users/` shows all three surfaces guarded — the page (`page.tsx`,
`requireAdminPage()`), the route handler (`api/users/route.ts`, `getAdminSession()` → 403), and the
action (`users/actions.ts`, `getAdminSession()` → typed result, with the client-supplied role
re-validated). A page that reads sensitive data re-checks at its own data boundary rather than
trusting the layout, because layout auth isn't re-evaluated on client-side navigation between pages.

### Each surface owns its own login — no role-based routing

Admin has its **own** OTP login (`apps/admin/src/app/login/`), so "log in to admin" never bounces
to web: the admin proxy (`apps/admin/src/proxy.ts`) sends unauthenticated users to admin's own
`/login?callbackURL=<the admin URL they wanted>` (never the main app's), and never redirects the
login route itself — that would loop. After signing in, the login form returns them there. The
`OtpLoginForm` (`@repo/auth/otp-login-form`) talks to Better Auth via the admin auth client's
`NEXT_PUBLIC_BETTER_AUTH_URL` override, so the OTP request/verify calls work cross-origin from
admin's own page.

There's no role-based routing decision anywhere in this flow — each surface just honors a safe
`callbackURL` or falls back to its own default (web → `/dashboard`, admin → `/`) via
**`safeRedirect`** (`@repo/auth/redirect`), which validates the target against the trusted-origin
allowlist (`AUTH_TRUSTED_ORIGINS`, shared with Better Auth's `trustedOrigins`): a same-origin path
or a trusted absolute URL is honored, anything else falls back. This is what prevents the
`callbackURL` from becoming an open redirect. Never `router.push` a raw `callbackURL` — run it
through `safeRedirect` first. Role is enforced separately, *after* auth, by the admin guard
(`requireAdminPage`) — a signed-in non-admin who reaches admin is sent to the **main app's**
`/dashboard`, not back to a login page (they're already authenticated, just not authorized).

Cross-origin cookies matter here too: web and admin normally run on different hosts/ports, so a
session created on one is only visible to the other when `AUTH_COOKIE_DOMAIN` is set to a shared
parent domain in production. In dev they typically share `localhost` as a host-only cookie, which
works without any extra configuration — don't assume that carries over to prod.

### Production requirements & hardening notes

- **`AUTH_TRUSTED_ORIGINS` is required in production.** `resolveTrustedOrigins` refuses to fall
  back to `localhost` when the app runs in production (it throws at startup with a clear message,
  but not during the build). Set it to the comma-separated absolute origins of web + admin
  (e.g. `https://example.com,https://admin.example.com`) — it backs both Better Auth's
  `trustedOrigins` and the `safeRedirect` allowlist.
- **Rate-limit IP keying trusts one proxy hop.** Anonymous keys (e.g. the feedback example) use the
  **rightmost** `x-forwarded-for` value — the hop your platform adds — not the leftmost, which the
  client controls and could rotate to bypass the limit. This assumes exactly one trusted proxy
  (Railway's default); adjust if you run more.
- **The dev email inbox / OTP reader are hard-gated on `NODE_ENV`.** `/dev/emails` and
  `/api/dev/latest-otp` require `NODE_ENV !== "production"` via `isDevInboxEnabled` — even setting
  `DEV_STATUS_ENABLED=true` in production can't expose them (they surface verification codes). The
  harmless status page (`/dev`) still honors `DEV_STATUS_ENABLED`.

## Adding OAuth Providers

In `packages/auth/src/server.ts`, add to the `betterAuth` config:

```typescript
socialProviders: {
  google: {
    clientId: process.env.GOOGLE_CLIENT_ID!,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
  },
},
```

Then declare the OAuth vars (don't hand-edit the generated env files): `bun run secrets:declare GOOGLE_CLIENT_ID --scope web` and `bun run secrets:declare GOOGLE_CLIENT_SECRET --scope web --sensitive`.

## Roles / Authorization

Authentication ("who are you") is separate from authorization ("what may you do"). The `User` model
has a `role` field (`@default("user")`), surfaced on `session.user.role` via a Better Auth
`additionalField`. That field is declared **`input: false`** in `packages/auth/src/server.ts`, so a
client can **never** set its own role through sign-up or profile update — the only way to become an
admin is a server-side write. This is the guard against privilege escalation; keep it.

Authorization logic lives in `@repo/auth`, not in individual apps:

- **`@repo/auth/roles`** — dependency-free predicates (`isAdmin(session)`, `ADMIN_ROLE`). Edge-safe
  and unit-tested; import it anywhere you need a role check without a redirect.
- **`requireAdmin()`** in `@repo/auth/session` — the server-side gate. Redirects unauthenticated
  users to `loginRedirect` and authenticated-but-non-admin users to `forbiddenRedirect`.

The **admin app** is admin-only: `apps/admin/src/app/(admin)/layout.tsx` calls `requireAdmin(...)`.
Note the edge proxy (`apps/admin/src/proxy.ts`) can only check cookie *presence* — it has no DB and
the cookie is opaque — so **role is enforced in the layout, not at the edge**. The layout is the
authoritative gate. There's no role-based routing decision before that point: an unauthenticated
visitor always lands on admin's own `/login` regardless of what role they'll turn out to have —
role is only checked after a session exists (see "Each surface owns its own login" above).

### Promote a user to admin

Role can't be set through the auth API, so use the server-side script (after the user has registered):

```bash
bun run db:make-admin you@example.com
```

To gate a new admin-only route or action, call `requireAdmin()` (redirect) or `isAdmin(session)`
(boolean) — don't re-implement the role comparison inline.
