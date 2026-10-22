import { Clock, Duration, Effect, Layer, Ref } from "effect";
import { RateLimit, RateLimitError } from "./service";
import { type WindowState, evaluateFixedWindow } from "./window";

/**
 * In-memory rate limiter (per-instance). Core-mode default — no DB writes. Uses `Ref.modify` for an
 * atomic read-decide-write, and Effect's `Clock` for testable time. Counters reset on restart and
 * are NOT shared across instances; production uses `PrismaRateLimitLive` for that.
 */
export const MemoryRateLimitLive = Layer.effect(
	RateLimit,
	Effect.gen(function* () {
		const store = yield* Ref.make(new Map<string, WindowState>());

		return {
			consume: (key, config) =>
				Effect.gen(function* () {
					const now = yield* Clock.currentTimeMillis;
					const windowMs = Duration.toMillis(config.window);

					const decision = yield* Ref.modify(store, (map) => {
						const prev = map.get(key) ?? null;
						const d = evaluateFixedWindow(prev, now, config.limit, windowMs);
						const next = d.allowed ? new Map(map).set(key, d.nextState) : map;
						return [d, next] as const;
					});

					if (decision.allowed) {
						return {
							remaining: decision.remaining,
							resetAtMs: decision.nextState.windowStartMs + windowMs,
						};
					}
					// Generic message — this surfaces to clients via `runAction`, so it must not leak the
					// key. Structured `retryAfterSeconds` carries the actionable detail.
					return yield* Effect.fail(
						new RateLimitError({
							message: "Rate limit exceeded",
							retryAfterSeconds: decision.retryAfterSeconds,
						}),
					);
				}),
		};
	}),
);
