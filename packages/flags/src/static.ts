import { Effect, Layer } from "effect";
import { type FeatureFlag, FeatureFlags } from "./service";

const defaults: Record<FeatureFlag, boolean> = {
	"new-dashboard": false,
	"beta-features": false,
};

export const StaticFeatureFlagsLive = (overrides: Partial<Record<FeatureFlag, boolean>> = {}) =>
	Layer.succeed(FeatureFlags, {
		isEnabled: (flag: FeatureFlag) => Effect.sync(() => overrides[flag] ?? defaults[flag] ?? false),
		getValue: <T = unknown>(_flag: string, defaultValue: T) => Effect.succeed(defaultValue),
		getAllFlags: () =>
			Effect.sync(() => ({ ...defaults, ...overrides }) as Record<string, boolean | string>),
	});
