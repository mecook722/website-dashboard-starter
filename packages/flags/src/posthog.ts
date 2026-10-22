import { Effect, Layer, Ref } from "effect";
import type { PostHog } from "posthog-js";
import { type FeatureFlag, FeatureFlags } from "./service";

export const PosthogFeatureFlagsLive = Layer.scoped(
	FeatureFlags,
	Effect.gen(function* () {
		const clientRef = yield* Ref.make<PostHog | null>(null);

		// PostHog must be initialized by the analytics package first.
		// Degrades gracefully — returns null if PostHog can't be loaded.
		const getClient: Effect.Effect<PostHog | null> = Effect.gen(function* () {
			const cached = yield* Ref.get(clientRef);
			if (cached) return cached;
			if (typeof window === "undefined") return null;

			const ph = yield* Effect.tryPromise({
				try: async () => {
					const mod = await import("posthog-js");
					return mod.default;
				},
				catch: () => null as never, // handled by orElseSucceed
			}).pipe(Effect.orElseSucceed(() => null as PostHog | null));

			if (ph) {
				yield* Ref.set(clientRef, ph);
			}
			return ph;
		});

		return {
			isEnabled: (flag: FeatureFlag) =>
				Effect.gen(function* () {
					const ph = yield* getClient;
					return ph?.isFeatureEnabled(flag) ?? false;
				}),
			getValue: <T = unknown>(flag: string, defaultValue: T) =>
				Effect.gen(function* () {
					const ph = yield* getClient;
					const value = ph?.getFeatureFlag(flag);
					return (value as T) ?? defaultValue;
				}),
			getAllFlags: () =>
				Effect.gen(function* () {
					const ph = yield* getClient;
					if (!ph) return {};
					const flags: FeatureFlag[] = ["new-dashboard", "beta-features"];
					const result: Record<string, boolean | string> = {};
					for (const flag of flags) {
						const value = ph.getFeatureFlag(flag);
						if (value !== undefined) {
							result[flag] = value;
						}
					}
					return result;
				}),
		};
	}),
);
