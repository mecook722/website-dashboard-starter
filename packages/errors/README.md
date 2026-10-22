# @repo/errors

Shared, cross-package tagged errors built on `Data.TaggedError`. Each error
carries a `readonly _tag: string` and a human-safe `readonly message: string`,
the contract `runAction` (`apps/web/src/lib/action.ts`) expects at the server
action boundary: tagged failures surface to the client as
`{ code: _tag, message }`.

Four errors live here: `DbError` (an unexpected infra fault — see its JSDoc
for why it should usually become a defect before it reaches a client),
`NotFoundError`, `ForbiddenError`, and `ValidationError` (a domain rule, not a
schema parse miss). `AppError` unions all four for effects that can fail with
more than one.

## Shared vs. inline

Put an error here only when more than one package or feature needs to catch
it by tag. An error used by exactly one feature slice belongs inline at its
point of use instead (see `FeedbackError` in
`apps/web/src/app/feedback/feedback.ts`). Don't promote an error here
speculatively — promote it once a second consumer actually needs it.

## Invariant: unique `_tag`

Every error's `_tag` must be unique across this package — it's how
`Effect.catchTag` and the `runAction` boundary discriminate failures.
`src/__tests__/tags.test.ts` enforces this by construction: it instantiates
one of each error and asserts no two share a `_tag`.
