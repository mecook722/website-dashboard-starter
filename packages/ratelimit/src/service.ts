import { Context, Data, type Duration, type Effect } from "effect";

/** A rate-limit rule: at most `limit` requests per `window` (a Duration or millis). */
export interface RateLimitConfig {
	readonly limit: number;
	readonly window: Duration.DurationInput;
}

/** Returned when a request is allowed. */
export interface RateLimitResult {
	readonly remaining: number;
	readonly resetAtMs: number;
}

/** Tagged failure for an over-limit request. Maps to a 429-style ActionResult at the boundary. */
export class RateLimitError extends Data.TaggedError("RateLimitError")<{
	readonly message: string;
	readonly retryAfterSeconds: number;
}> {}

/**
 * The rate-limit standard. `consume(key, config)` counts one request against `key` and either
 * succeeds (allowed) or fails with `RateLimitError` (over limit). Reject-based (not throttle-by-
 * delay) so it's correct for inbound abuse protection. Provided by `RateLimitLive` — in-memory in
 * dev/test, Postgres-backed in production. Keys should be namespaced (e.g. `feedback:<user>`).
 */
export class RateLimit extends Context.Tag("RateLimit")<
	RateLimit,
	{
		readonly consume: (
			key: string,
			config: RateLimitConfig,
		) => Effect.Effect<RateLimitResult, RateLimitError>;
	}
>() {}
