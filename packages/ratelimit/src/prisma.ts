import { prisma } from "@repo/db";
import { Clock, Duration, Effect, Layer } from "effect";
import { RateLimit, RateLimitError } from "./service";
import { evaluateFixedWindow } from "./window";

/**
 * Postgres-backed rate limiter — counters survive restarts and are shared across instances. Uses
 * the shared `RateLimit` table (same shape Better Auth's `storage: "database"` expects: `key`,
 * `count`, `lastRequest`), so app and auth rate-limit state live together. Read-decide-write runs
 * in a single interactive transaction. Namespace keys to avoid colliding with Better Auth's rows.
 */
export const PrismaRateLimitLive = Layer.succeed(RateLimit, {
	consume: (key, config) =>
		Effect.gen(function* () {
			const now = yield* Clock.currentTimeMillis;
			const windowMs = Duration.toMillis(config.window);

			const decision = yield* Effect.tryPromise({
				try: () =>
					prisma.$transaction(async (tx) => {
						const row = await tx.rateLimit.findFirst({ where: { key } });
						const prev = row ? { count: row.count, windowStartMs: Number(row.lastRequest) } : null;
						const d = evaluateFixedWindow(prev, now, config.limit, windowMs);
						if (d.allowed) {
							const data = {
								count: d.nextState.count,
								lastRequest: BigInt(d.nextState.windowStartMs),
							};
							if (row) {
								await tx.rateLimit.update({ where: { id: row.id }, data });
							} else {
								await tx.rateLimit.create({ data: { key, ...data } });
							}
						}
						return d;
					}),
				catch: (error) =>
					new RateLimitError({
						message: error instanceof Error ? error.message : "Rate limit store error",
						retryAfterSeconds: 0,
					}),
			});

			if (decision.allowed) {
				return {
					remaining: decision.remaining,
					resetAtMs: decision.nextState.windowStartMs + windowMs,
				};
			}
			// Generic message — surfaces to clients via `runAction`, so it must not leak the key.
			return yield* Effect.fail(
				new RateLimitError({
					message: "Rate limit exceeded",
					retryAfterSeconds: decision.retryAfterSeconds,
				}),
			);
		}),
});
