import { Effect, Layer, Ref } from "effect";
import type { PostHog } from "posthog-js";
import { parseEventProperties } from "./events";
import { Analytics } from "./service";

export const PosthogAnalyticsLive = (apiKey: string, host?: string) =>
	Layer.scoped(
		Analytics,
		Effect.gen(function* () {
			const clientRef = yield* Ref.make<PostHog | null>(null);

			// Degrades gracefully — returns null if PostHog can't be loaded
			const getClient: Effect.Effect<PostHog | null> = Effect.gen(function* () {
				const cached = yield* Ref.get(clientRef);
				if (cached) return cached;
				if (typeof window === "undefined") return null;

				const ph = yield* Effect.tryPromise({
					try: async () => {
						const mod = await import("posthog-js");
						const posthog = mod.default;
						posthog.init(apiKey, {
							api_host: host || "https://us.i.posthog.com",
						});
						return posthog;
					},
					catch: () => null as never,
				}).pipe(Effect.orElseSucceed(() => null as PostHog | null));

				if (ph) {
					yield* Ref.set(clientRef, ph);
				}
				return ph;
			});

			yield* Effect.addFinalizer(() =>
				Effect.gen(function* () {
					const client = yield* Ref.get(clientRef);
					if (client && typeof window !== "undefined") {
						client.reset();
					}
				}),
			);

			return {
				identify: (userId, traits) =>
					Effect.gen(function* () {
						const ph = yield* getClient;
						ph?.identify(userId, traits);
					}),
				track: (event, properties) =>
					Effect.gen(function* () {
						// Validate against the event catalog at the boundary — a malformed
						// payload throws here (surfaced as a defect) rather than shipping bad
						// data to PostHog. `properties` is already typed against the schema;
						// this is the runtime guarantee for anything that crossed a boundary.
						const validated = parseEventProperties(event, properties);
						const ph = yield* getClient;
						ph?.capture(event, validated);
					}),
				page: (name, properties) =>
					Effect.gen(function* () {
						const ph = yield* getClient;
						ph?.capture("$pageview", { ...properties, $current_url: name });
					}),
				reset: () =>
					Effect.gen(function* () {
						const ph = yield* getClient;
						ph?.reset();
					}),
			};
		}),
	);
