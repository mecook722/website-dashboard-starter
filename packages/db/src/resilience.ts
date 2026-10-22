import { DbError } from "@repo/errors";
import { Duration, Effect, Schedule } from "effect";
import { prisma } from "./index";

/**
 * Prisma error codes that indicate a transient, infrastructure-level failure
 * rather than a domain outcome — safe to retry:
 * - `P1001` — can't reach the database server (unreachable).
 * - `P1002` — the database server was reached but timed out.
 * - `P1008` — operations timed out.
 * - `P1017` — the server closed the connection.
 * - `P2024` — timed out fetching a connection from the pool.
 */
const RETRYABLE_PRISMA_CODES: ReadonlySet<string> = new Set([
	"P1001",
	"P1002",
	"P1008",
	"P1017",
	"P2024",
]);

/** Narrow, structural check for "looks like a Prisma error" without importing Prisma's classes. */
function hasStringCode(cause: unknown): cause is { code: string } {
	return (
		typeof cause === "object" &&
		cause !== null &&
		"code" in cause &&
		typeof (cause as { code: unknown }).code === "string"
	);
}

/**
 * Maps an unknown thrown value (from a Prisma call, or from a timeout) to a
 * `DbError`. If `cause` carries a Prisma-style string `code`, that code is
 * preserved and `retryable` is derived from {@link RETRYABLE_PRISMA_CODES}.
 * Anything else — a plain `Error`, a non-Prisma throw — becomes a
 * non-retryable `DbError` with a generic message. `cause` is always kept for
 * observability, never surfaced to the client.
 */
export function toDbError(cause: unknown): DbError {
	if (hasStringCode(cause)) {
		return new DbError({
			message: "Database operation failed",
			code: cause.code,
			retryable: RETRYABLE_PRISMA_CODES.has(cause.code),
			cause,
		});
	}
	return new DbError({
		message: "Database operation failed",
		retryable: false,
		cause,
	});
}

/**
 * Runs a Prisma operation as a resilient, typed Effect.
 *
 * `operation` is wrapped with `Effect.tryPromise` (any throw becomes a typed
 * `DbError` via {@link toDbError}), then given a per-attempt timeout
 * (`timeoutMillis`, default 10s — a hung attempt also fails as a retryable
 * `DbError` rather than hanging the caller), then retried with exponential
 * backoff up to `maxRetries` times (default 3, base delay `baseDelayMillis`,
 * default 50ms).
 *
 * Only `retryable` failures are retried — a non-retryable `DbError` (a
 * unique-constraint violation surfacing here as an infra fault, for example)
 * fails on the first attempt. This function never throws; it always returns
 * a typed `Effect.Effect<A, DbError>`.
 *
 * **This does not translate domain conditions.** "Not found" and "unique
 * conflict" are expected outcomes, not infrastructure faults — map those to
 * a domain error (`NotFoundError`, `ValidationError`, ...) in the caller
 * BEFORE or immediately after calling this, rather than letting them ride
 * through as a `DbError`. See `DbError`'s JSDoc in `@repo/errors` for why a
 * `DbError` that reaches the `runAction` boundary unchanged should become a
 * defect, not a client-visible result.
 */
export function tryDbOperation<A>(
	operation: () => Promise<A>,
	options?: {
		readonly timeoutMillis?: number;
		readonly maxRetries?: number;
		readonly baseDelayMillis?: number;
	},
): Effect.Effect<A, DbError> {
	const timeoutMillis = options?.timeoutMillis ?? 10000;
	const maxRetries = options?.maxRetries ?? 3;
	const baseDelayMillis = options?.baseDelayMillis ?? 50;

	return Effect.tryPromise({
		try: operation,
		catch: toDbError,
	}).pipe(
		Effect.timeoutFail({
			duration: Duration.millis(timeoutMillis),
			onTimeout: () =>
				new DbError({
					message: "Database operation timed out",
					retryable: true,
				}),
		}),
		Effect.retry({
			while: (error) => error.retryable,
			schedule: Schedule.compose(
				Schedule.exponential(Duration.millis(baseDelayMillis)),
				Schedule.recurs(maxRetries),
			),
		}),
	);
}

/**
 * Liveness check for the shared `prisma` singleton — round-trips a trivial
 * `SELECT 1` through {@link tryDbOperation} (no retries: a health check
 * should report the current state, not mask it behind backoff) and maps
 * success to `true`. A failure is a `DbError`, not a `false` — callers that
 * want a boolean should `Effect.catchAll(() => Effect.succeed(false))`.
 */
export function checkDbHealth(): Effect.Effect<boolean, DbError> {
	return tryDbOperation(() => prisma.$queryRaw`SELECT 1`, { maxRetries: 0 }).pipe(
		Effect.map(() => true),
	);
}
