# Decision Rules — When to Use What

> **Read this before building a new feature.** Each section is a fork-in-the-road you
> hit mid-feature. Pick the column that matches; the **rule** is the default, the examples
> are the tie-breakers. When in doubt, prefer the cheaper/left option and call out the
> choice in your summary.
>
> This file is the single source of truth for these defaults. The one-liners in
> `CLAUDE.md` → *Domain-Specific Rules* point here. If a rule changes, change it here.

---

## 1. Background job (`@repo/jobs`) vs inline work

**Rule:** run it inline if it is user-facing and fast; enqueue a job if it is retryable,
slow, or not part of the immediate UX.

| Enqueue via `Jobs.enqueue` | Run inline (`await` / Effect in the request) |
|---|---|
| Webhook processing, content revalidation | Reading/writing the row the user just submitted |
| Image / file processing, transcoding | Validation, auth checks, cheap derived writes |
| Retryable third-party calls (provider may fail) | A single fast call (≲200ms) on the happy path |
| Audit / event fan-out to many recipients | Anything the user is blocked on and must see the result of |
| Anything that should survive a request timeout | |

**Core-mode note:** `InlineJobsLive` runs enqueued jobs synchronously when no `REDIS_URL` is
set — so enqueuing is *always* safe locally, and the call site doesn't change between modes.
Register the handler in `apps/worker/src/handlers.ts` and the payload schema in
`packages/jobs/src/registry.ts`.

**Golden path (canonical shape to copy):** a user action enqueues `send-welcome-email` — the
handler lives in `apps/worker/src/handlers.ts`, the typed payload in
`packages/jobs/src/registry.ts`. A live web-route enqueue call is being wired as the reference
exemplar; until it lands, follow the handler + registry shape. The only existing job code today
is that handler and the worker cron (`apps/worker/src/weekly.ts`).

## 2. UI string in `@repo/copy` vs content in Payload CMS

**Rule:** developer-owned structural text → `packages/copy`; editor-owned content a
non-developer would change without a deploy → Payload.

| `packages/copy` (`as const`, split by domain) | Payload CMS (`Pages` collection) |
|---|---|
| Button labels, nav labels, form placeholders | Landing / marketing copy |
| Validation messages, error strings | Feature descriptions, help content |
| Anything that requires a code deploy to change | Anything a non-dev should edit live |

This is the model the other sections aspire to — it's already crisp in `CLAUDE.md` →
*Copy boundary rule*.

## 3. Feature flag (`@repo/flags`) vs env var vs hardcode

Flags and env vars are **not** interchangeable — they live at different layers and solve
different problems. Put each value where its *lifecycle* belongs:

| Value | Goes in | Why not the others |
|---|---|---|
| **Secret** — API key, DB/Redis URL, signing secret | env / secret manager (`secrets:declare`) | A flag can't hold a secret, and the flag service itself needs creds to boot. |
| **Backend selector** — `DATABASE_URL`, `REDIS_URL`, R2/S3, `SMTP_URL`, `SENTRY_DSN` | env | The Core-vs-Integrated factories key off env-var **presence** to pick a layer, at boot, before any flag fetch. Chicken-and-egg. |
| **Behavioral toggle** — staged rollout, kill-switch, A/B, merged-but-not-launched | **flag** (`@repo/flags`) | An env var that gates *behavior* needs a redeploy to change and is invisible to product/ops. This is the anti-pattern flags exist to kill. |
| **Stable constant** — copy, validation limits, business rules | code / `packages/copy` | Flagging adds a network dependency and a test branch for no benefit. |

So the instinct "prefer flags over env vars" is right **only for behavioral toggles** — an
`ENABLE_NEW_CHECKOUT` env var should be a flag. Secrets and backend selectors stay env vars by
necessity. Stable constants stay in code.

Two things to keep honest:

- **Over-flagging is debt.** Every flag is a permanent runtime branch you must test in *both*
  states, plus a network call with a failure mode. A flag needs a removal story (launch → delete
  the flag and the dead branch) or it rots. The win is "the right toggles are flags," not "max
  flags."
- **Flags stay Core-safe by construction.** In Core mode, `StaticFeatureFlagsLive` serves the
  typed fallback defaults, so a flag is really "a hardcoded default PostHog can override at
  runtime." Add the typed key to `packages/flags/src/service.ts` with an explicit default;
  missing flag config must never break startup.

## 4. New provider behind an Effect service/layer vs call it inline

**Rule:** any third-party SDK / vendor client goes behind a `@repo/*` Effect service with a
production layer **and** a Core-mode fallback. Never import a vendor SDK into an app folder.

| Wrap in a service (`packages/<x>`) | Acceptable inline |
|---|---|
| Anything with an SDK or API key | Calling your own internal API route |
| Anything that must degrade in Core mode | Pure local computation |
| Reused across apps | Truly one-off, no vendor, no secret |

See `docs/adding-a-provider.md` for the full walkthrough. The vendor-boundary rule in
`CLAUDE.md` is non-negotiable.

## 5. Email: send inline vs enqueue

**Rule:** this is §1 applied to email. Await the send inline only when the user is genuinely
blocked on it (rare). Otherwise enqueue — third-party email is the canonical "retryable, slow,
not immediate-UX" case.

| Enqueue (default) | Inline await |
|---|---|
| Welcome / digest / notification emails | A flow that must confirm "email sent" before responding |
| Anything triggered by a user action but not awaited | |

## 6. Must it stay Core-mode-safe?

**The invariant, for everyone:** a service either **degrades gracefully** with a documented
fallback, or it **fails loudly at startup** with a clear message. Never a hard dependency that
fails mysteriously at runtime.

The default differs by *who you are*:

- **Building this template** (you're hardening the starter): Core-mode-safety is sacred — it *is*
  the product. Every optional integration needs a fallback layer (Noop / Console / Local / Inline
  / Static) selected by its factory when its env var is absent. Never make an optional service a
  hard requirement of local dev or CI.
- **Building a product in this template** (you ran `bun run init`): Core mode is the **dev / CI /
  onboarding default** — keep it for as long as it's cheap (clone-and-run, fast CI). But you may
  *consciously promote* a provider from optional-with-fallback to a hard dependency once it's
  genuinely core to your product (a photo app *is* its storage). When you do, fail loud at boot —
  don't let it fail mysteriously at runtime.

**Scaling reality check:** `InlineJobsLive` and `LocalStorageLive` are dev / single-instance only
(in-memory handlers; local `./uploads`). A horizontally-scaled production app has *already*
effectively promoted jobs → Redis/BullMQ and storage → R2. So in practice: **Core mode = dev / CI
/ evaluation ergonomics; production selects real backends.** See `docs/core-vs-integrated.md`.

## 7. Analytics events & error capture

Two forks that agents hit at every mutation point. The worked example for both is the canonical
feedback slice — `apps/web/src/app/feedback/feedback.ts` (the effect core: tagged `FeedbackError`,
Valibot schema, `buildFeedbackEffect`) plus `apps/web/src/app/feedback/actions.ts` (the
`"use server"` boundary, which exports only the async `submitFeedback`). Read them before building
a new feature.

### 7a. Where to track an event: client autocapture vs server catalog vs don't track

**Rule:** track a *domain* event server-side, at the mutation point, through the typed catalog
(`packages/analytics/src/events.ts`). Leave pageviews and generic interaction telemetry to the
client PostHog provider. Track nothing that isn't one of those two.

| Client autocapture (PostHog provider) | Server catalog event (`Analytics.track`) | Don't track |
|---|---|---|
| Pageviews, route changes | A business fact: user signed up, feedback submitted, invoice paid | Debug/trace data — use Observability logs |
| Clicks / form interactions (autocapture) | Anything you'd build a funnel or a metric on | Anything gated on data you can't put in the catalog schema |
| Runs in `apps/web/src/components/analytics/`, consent-gated | Emitted in the server action beside the DB write, after it succeeds | PII (email, name, IP, tokens) — never a property |

**Why server-side for domain events:** the mutation point is the one place that knows the fact
actually happened (the row is written). The catalog makes it typed — you **cannot** `track` an
event that isn't declared, so the name and payload are checked at compile time and re-validated at
runtime. **Add the schema first** (`object_verb` snake_case name, snake_case keys, flat primitives,
no PII beyond what the schema lists), then emit. That's the forcing function.

**Failure semantics:** tracking must never fail the operation. In Core mode `NoopAnalyticsLive`
logs to console; the PostHog layer degrades rather than throwing. Do not wrap `track` in error
handling that could surface to the user — persist first, track after, and let analytics be
best-effort by construction. Naming/payload details: `docs/claude-patterns.md` → *Adding an
analytics event*, and the header comment in `events.ts`.

### 7b. Is an error a domain result or a captured incident?

**Rule:** a *domain outcome* is a tagged Effect error returned to the caller as an `ActionResult`
— **not** an incident, never captured. A *defect* (a thrown exception, a broken invariant) is an
incident — captured **once**, at the boundary, and flattened to generic copy. Agents almost never
call `captureException` directly; `runAction` does it for them.

| Domain result — tagged error, returned, NOT captured | Captured incident — defect, `captureException`, generic copy |
|---|---|
| `NotFound`, `Forbidden`, `FeedbackError` (a modeled failure) | An unexpected throw / broken invariant inside the effect |
| Validation miss (`ValidationError` from `runValidatedAction`) | A bug the user can't correct and shouldn't see the details of |
| Surfaces to the client as `{ ok:false, error:{ code:_tag, message } }` | Surfaces as `{ ok:false, error:{ code:"InternalError", message: errors.internal } }` |
| Expected — the user (or caller) can act on it | Unexpected — someone needs to be paged, not the user |

**How the boundary encodes this** (`apps/web/src/lib/action.ts`): `runAction(name, effect)` maps
a tagged failure to its `_tag` as `code` and passes it through untouched; `Effect.catchAllDefect`
captures the defect via `Observability.captureException(cause, { action: name })` then returns the
generic `InternalError`. `runValidatedAction` short-circuits a Valibot miss to a `ValidationError`
result **before** the effect runs — validation errors are user-correctable input, never captured.

**Context object shape:** flat, PII-light, string/primitive values. `runAction` always adds
`{ action: name }`; add a stable `userId` or resource id when it aids triage, never raw PII. Match
the `captureException(error, context?)` signature in `packages/observability/src/service.ts`.

**When you *would* call `captureException` yourself:** outside a `runAction` boundary — e.g. a
worker consumer or cron handler catching a job failure (see `apps/worker/src/handlers.ts`, which
routes failures to `captureException`). Inside a server action, don't — the boundary owns it.

**Email/job failure inside a feature flow:** persist first, then enqueue best-effort. A failed
enqueue is a `logWarning`, not a surfaced error — the row is already saved, so a follow-up email
that didn't queue must not turn a successful submission into an error. The feedback effect core
(`feedback.ts`) does exactly this:
`jobs.enqueue(...).pipe(Effect.catchAll((error) => Effect.logWarning(...)))`.

## 8. Rate limiting: `@repo/ratelimit` vs Better Auth native vs nothing

**Rule:** rate-limit at the boundary that owns the route. Better Auth owns `/api/auth/*`, so its
native limiter guards those; everything else the app owns goes through the `@repo/ratelimit`
standard. Both are **reject-based (429)** — they refuse over-limit requests, not delay them.

| Better Auth native `rateLimit` | `@repo/ratelimit` service | Nothing |
|---|---|---|
| Auth endpoints (`/sign-in/email`, `/email-otp/*`, `/sign-up/email`) | Any server action / route handler / worker the app controls | Pure reads with no cost and no abuse surface |
| Configured in `packages/auth/src/server.ts` (`window`/`max` + `customRules`) | `RateLimit.consume(key, { limit, window })` inside the effect; `RateLimitError` flows through `runAction` to a `{ code: "RateLimitError" }` result | — |
| Reject 429; DB-backed in prod, memory in dev | Same semantics; `RateLimitLive` picks Prisma (prod) or Memory (dev) | — |

**Why not Effect's built-in `RateLimiter`:** it *throttles by delaying* over-limit calls (correct
for respecting an outbound API's quota), not *rejecting* them — the wrong shape for inbound abuse
protection, where you want a fast 429, not a held-open connection. So the standard is a small
reject-based fixed-window service. Use Effect's `RateLimiter` only for the outbound-throttle case.

**How to apply it** (worked example: the feedback slice, `apps/web/src/app/feedback/`): key by the
most specific stable identifier — user id when signed in, else client IP (`x-forwarded-for`) —
namespaced (`feedback:<who>`). `consume` first, before doing work; a `RateLimitError` is a tagged
domain result (like `FeedbackError`), surfaced by code, never captured. Counters live in the shared
`RateLimit` Postgres table in production and in-memory in dev — same table Better Auth's
`storage: "database"` uses.

---

### Quick index (the `CLAUDE.md` pointer mirrors this)

| Fork | Default | Section |
|---|---|---|
| Job vs inline | inline if fast + user-facing, else enqueue | §1 |
| Copy vs CMS | dev text → copy, editor text → Payload | §2 |
| Flag vs env vs hardcode | behavioral toggle → flag; secret/backend → env; constant → code | §3 |
| Provider vs inline | any SDK / secret → service + fallback | §4 |
| Email inline vs enqueue | enqueue by default | §5 |
| Core-mode-safe | degrade or fail-loud; sacred in the template, dev/CI default downstream | §6 |
| Track event: client vs server catalog | domain fact → server catalog event; pageviews → client autocapture | §7a |
| Error: domain result vs incident | tagged error → returned result (not captured); defect → captured, generic copy | §7b |
| Rate limit: app vs auth vs none | app boundary → `@repo/ratelimit`; auth routes → Better Auth native; both reject (429) | §8 |
