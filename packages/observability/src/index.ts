import { AppConfig, type Env, isActiveValue } from "@repo/config";
import { Effect, Layer } from "effect";
import { ConsoleObservabilityLive } from "./console";
import { PostHogObservabilityLive } from "./posthog";
import type { Observability } from "./service";

export { Observability, ObservabilityError } from "./service";
export { ConsoleObservabilityLive } from "./console";
export { PostHogObservabilityLive } from "./posthog";
export { StructuredLogger, StructuredLoggerLive, logInfo, logWarn, logError } from "./logger";
export { sentryDsn } from "./sentry";

/** Chooses PostHog when a real key is configured, otherwise console logging. */
export function resolveObservabilityLayer(env: Env): Layer.Layer<Observability> {
	const key = env.POSTHOG_KEY;
	if (isActiveValue(key)) {
		return PostHogObservabilityLive(key, env.POSTHOG_HOST);
	}
	return ConsoleObservabilityLive;
}

export const ObservabilityLive: Layer.Layer<Observability, never, AppConfig> = Layer.unwrapEffect(
	Effect.gen(function* () {
		const config = yield* AppConfig;
		return resolveObservabilityLayer(config.env);
	}),
);
