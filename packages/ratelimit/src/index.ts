import { AppConfig, type Env } from "@repo/config";
import { Effect, Layer } from "effect";
import { MemoryRateLimitLive } from "./memory";
import { PrismaRateLimitLive } from "./prisma";
import type { RateLimit } from "./service";

export {
	RateLimit,
	RateLimitError,
	type RateLimitConfig,
	type RateLimitResult,
} from "./service";
export { MemoryRateLimitLive } from "./memory";
export { PrismaRateLimitLive } from "./prisma";
export { evaluateFixedWindow, type WindowState, type WindowDecision } from "./window";

/**
 * Production keeps rate-limit counters in Postgres (shared across instances); dev/test keeps them
 * in-memory (per-instance, no DB writes — Core-mode friendly). Both reject over-limit requests
 * with `RateLimitError` (429 semantics), so behavior is identical, only the durability differs.
 */
export function resolveRateLimitLayer(env: Env): Layer.Layer<RateLimit> {
	return env.NODE_ENV === "production" ? PrismaRateLimitLive : MemoryRateLimitLive;
}

export const RateLimitLive: Layer.Layer<RateLimit, never, AppConfig> = Layer.unwrapEffect(
	Effect.gen(function* () {
		const config = yield* AppConfig;
		return resolveRateLimitLayer(config.env);
	}),
);
