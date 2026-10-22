import { AppConfig, type Env, firstActiveValue } from "@repo/config";
import { Effect, Layer } from "effect";
import { PosthogFeatureFlagsLive } from "./posthog";
import type { FeatureFlags } from "./service";
import { StaticFeatureFlagsLive } from "./static";

export { FeatureFlags, type FeatureFlag } from "./service";
export { StaticFeatureFlagsLive } from "./static";
export { PosthogFeatureFlagsLive } from "./posthog";

/** Chooses PostHog when a real key is configured, otherwise static defaults. */
export function resolveFeatureFlagsLayer(env: Env): Layer.Layer<FeatureFlags> {
	const key = firstActiveValue(env.NEXT_PUBLIC_POSTHOG_KEY, env.POSTHOG_KEY);
	if (key) {
		return PosthogFeatureFlagsLive;
	}
	return StaticFeatureFlagsLive();
}

export const FeatureFlagsLive: Layer.Layer<FeatureFlags, never, AppConfig> = Layer.unwrapEffect(
	Effect.gen(function* () {
		const config = yield* AppConfig;
		return resolveFeatureFlagsLayer(config.env);
	}),
);
