# Patterns — the golden-path exemplar index

**Building something? Start here.** This is the map from *what you're doing* to
*the canonical file to copy*. Every exemplar it points at is real, compiling,
tested code — not a snippet in a doc — so it can't silently drift from reality.
When in doubt, open the exemplar and follow its shape.

Three references, three jobs:

- **This index** — *which file do I copy?* (task → exemplar)
- [`decision-rules.md`](../decision-rules.md) — *which option do I pick?* (the when-to-use-what forks)
- [`claude-patterns.md`](../claude-patterns.md) — *how do I write it?* (inline recipes)

> Why exemplars over prose: the reference backend this repo borrows from had
> convention docs that rotted (wrong app count, an error envelope and pagination
> shape that didn't exist in code). The fix is to make the *canonical code* the
> reference and keep it under test. Copy the file; don't trust a paraphrase.

## Task → exemplar

| I'm going to… | Copy this exemplar | Rule of thumb |
|---|---|---|
| **Build a feature** (form → server action → persist/track/enqueue → typed result) | [`apps/web/src/app/feedback/feedback.ts`](../../apps/web/src/app/feedback/feedback.ts) + [`actions.ts`](../../apps/web/src/app/feedback/actions.ts) | Effect core in one file; the thin `"use server"` boundary in another. |
| **Run a server action** at the boundary | [`apps/web/src/lib/action.ts`](../../apps/web/src/lib/action.ts) (`runValidatedAction`) | Never call `AppRuntime.runPromise` directly — the boundary owns error capture. |
| **Model an error** | Shared → [`packages/errors/src/index.ts`](../../packages/errors/src/index.ts); single-use → inline `Data.TaggedError` (e.g. `FeedbackError` in `feedback.ts`) | In the package only when a *second* consumer must catch it by tag. |
| **Access the database** | [`packages/db/src/resilience.ts`](../../packages/db/src/resilience.ts) (`tryDbOperation`) | Never call Prisma bare — wrap it for timeout + retry + typed `DbError`. |
| **Use a DB type** | [`@repo/db/types`](../../packages/db/src/types.ts) | Never import `@prisma/client` directly — the curated surface is the source of truth. |
| **Validate input / define a schema** | [`packages/schema/src/*`](../../packages/schema/src) (`idSchema`, `paginationRequestSchema`, `emailSchema`) | `schema → v.InferOutput → XT`; branded IDs; shared primitives live here, one-off schemas next to their feature. |
| **Add a vendor integration** (any SDK / secret) | [`claude-patterns.md` §"Adding an Effect service method"](../claude-patterns.md) + [`packages/analytics/src`](../../packages/analytics/src) (gold-standard provider) | `Context.Tag` + production Layer + Core-mode fallback Layer. |
| **Track an analytics event** | [`packages/analytics/src/events.ts`](../../packages/analytics/src/events.ts) | Declare the typed event first (`object_verb`, no PII); track server-side at the mutation point. |

## The P1 exemplars (what to copy, and why it's shaped that way)

### Errors — tagged, shared-vs-inline, DbError-as-defect
Exemplar: [`packages/errors/src/index.ts`](../../packages/errors/src/index.ts).
Every error is a `Data.TaggedError` carrying a client-safe `message`, satisfying
the `{ _tag, message }` contract [`runAction`](../../apps/web/src/lib/action.ts)
maps to an `ActionResult`. **Shared** errors (a second consumer catches them by
tag) live in `@repo/errors`; **single-use** errors stay inline at their point of
use (see `FeedbackError`). A `DbError` is an infrastructure fault, not a domain
outcome — turn it into a defect at the boundary
(`Effect.catchTag("DbError", Effect.die)`) so observability captures it instead
of leaking to the client. `_tag`s must be unique (enforced by a test).

### Database — resilient, typed access
Exemplar: [`packages/db/src/resilience.ts`](../../packages/db/src/resilience.ts).
`tryDbOperation(() => prisma.…)` returns a typed `Effect<A, DbError>` with a
per-attempt timeout and exponential-backoff retry limited to transient Postgres
codes. Map expected conditions (not-found, unique conflict) to domain errors
*before* they surface as a `DbError`. Types come from
[`@repo/db/types`](../../packages/db/src/types.ts) — the curated allowlist, never
`@prisma/client` directly.

### Schemas — inference + branded IDs
Exemplar: [`packages/schema/src/id.ts`](../../packages/schema/src/id.ts).
`idSchema("Entity")` produces a *branded* id type, so a `UserId` is not
assignable to a `ProjectId` at compile time. Always
`export const xSchema = …; export type XT = v.InferOutput<typeof xSchema>;` —
never hand-write a type that has a runtime shape. Shared primitives
(`emailSchema`, pagination) live in `@repo/schema`; feature-specific schemas stay
colocated with the feature.

## Adding a new pattern here

A pattern earns a row when it's used (or should be used) by more than one
feature. Land the canonical exemplar as real, tested code first, then add the row
pointing at it — the index references files, never paraphrases them.
