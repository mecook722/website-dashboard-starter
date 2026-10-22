import { Data } from "effect";

/**
 * Shared, cross-package tagged errors.
 *
 * Every class here satisfies the boundary contract `runAction` expects
 * (`apps/web/src/lib/action.ts`): a `readonly _tag: string` discriminant and a
 * `readonly message: string` that is safe to show a client verbatim. A tagged
 * failure surfaces to the caller as `{ code: _tag, message }` — never
 * captured to observability, because it's a domain outcome, not a bug.
 *
 * **Shared vs. inline.** An error belongs in this package only if more than
 * one package or feature needs to catch it by tag (e.g. a `NotFoundError`
 * thrown by a repository and handled generically by a service layer). An
 * error used by exactly one feature slice should be declared inline at its
 * point of use instead — see `FeedbackError` in
 * `apps/web/src/app/feedback/feedback.ts` for the local pattern. Don't
 * promote an error here "just in case"; promote it when a second consumer
 * actually needs it.
 */

/**
 * An UNEXPECTED database or infrastructure fault — not a domain outcome.
 *
 * `DbError` means something went wrong with the storage layer itself
 * (connection lost, pool exhausted, query timed out), not that the caller's
 * request was invalid or the data they asked for doesn't exist. Expected
 * conditions — "no row with that id", "unique constraint on email" — must be
 * translated to a domain error (`NotFoundError`, `ValidationError`, or a
 * feature-local tagged error) BEFORE they reach this type.
 *
 * **This is effectively fatal at the `runAction` boundary.** Because
 * `runAction` surfaces every tagged error straight to the client and only
 * captures *defects* to observability, a `DbError` that reaches the boundary
 * unchanged becomes a silent client-facing failure with no observability
 * signal. Callers should instead turn a genuine `DbError` into a defect —
 * e.g. `effect.pipe(Effect.catchTag("DbError", Effect.die))` — so it is
 * captured and alerted on like the infrastructure fault it is, and the
 * client gets the generic `InternalError` copy instead of a raw DB message.
 */
export class DbError extends Data.TaggedError("DbError")<{
	readonly message: string;
	readonly code?: string;
	readonly retryable: boolean;
	readonly cause?: unknown;
}> {}

/** An entity the caller asked for could not be found. */
export class NotFoundError extends Data.TaggedError("NotFoundError")<{
	readonly message: string;
	readonly entity?: string;
}> {}

/** The caller is authenticated but not permitted to perform this action. */
export class ForbiddenError extends Data.TaggedError("ForbiddenError")<{
	readonly message: string;
}> {}

/**
 * A domain validation rule was violated.
 *
 * Distinct from a schema *parse* miss — `runValidatedAction` already emits a
 * generic `{ code: "ValidationError" }` result when Valibot rejects raw
 * input before an effect ever runs. This class is for validation that can
 * only be checked once you have parsed, typed data and domain context (e.g.
 * "end date must be after start date"), and it deliberately shares the same
 * `"ValidationError"` `_tag`/code so the client-side handling is identical
 * either way.
 */
export class ValidationError extends Data.TaggedError("ValidationError")<{
	readonly message: string;
	readonly field?: string;
}> {}

/**
 * The shared error union. Use this to type an effect's error channel when it
 * can fail with more than one of the errors above. Single-use, feature-local
 * errors are NOT part of this union — declare and union them inline at their
 * point of use instead (see the module doc above).
 */
export type AppError = DbError | NotFoundError | ForbiddenError | ValidationError;
