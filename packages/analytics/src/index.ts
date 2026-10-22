import { AppConfig, type Env, firstActiveValue } from "@repo/config";
import { Effect, Layer } from "effect";
import { NoopAnalyticsLive } from "./noop";
import { PosthogAnalyticsLive } from "./posthog";
import type { Analytics } from "./service";

export { Analytics } from "./service";
export {
	type EventName,
	type EventProperties,
	eventSchemas,
	isEventName,
	parseEventProperties,
} from "./events";
export { NoopAnalyticsLive } from "./noop";
export { PosthogAnalyticsLive } from "./posthog";

/** Chooses PostHog when a real key is configured, otherwise the noop fallback. */
export function resolveAnalyticsLayer(env: Env): Layer.Layer<Analytics> {
	const key = firstActiveValue(env.NEXT_PUBLIC_POSTHOG_KEY, env.POSTHOG_KEY);
	if (key) {
		const host = env.NEXT_PUBLIC_POSTHOG_HOST || env.POSTHOG_HOST;
		return PosthogAnalyticsLive(key, host);
	}
	return NoopAnalyticsLive;
}

export const AnalyticsLive: Layer.Layer<Analytics, never, AppConfig> = Layer.unwrapEffect(
	Effect.gen(function* () {
		const config = yield* AppConfig;
		return resolveAnalyticsLayer(config.env);
	}),
);
