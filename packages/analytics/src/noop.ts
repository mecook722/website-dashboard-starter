import { Effect, Layer } from "effect";
import { Analytics } from "./service";

export const NoopAnalyticsLive = Layer.succeed(Analytics, {
	identify: (userId, traits) =>
		Effect.sync(() => {
			if (process.env.NODE_ENV === "development") {
				console.log(`[analytics:noop] identify ${userId}`, traits);
			}
		}),
	track: (event, properties) =>
		Effect.sync(() => {
			if (process.env.NODE_ENV === "development") {
				console.log(`[analytics:noop] track "${event}"`, properties);
			}
		}),
	page: (name, properties) =>
		Effect.sync(() => {
			if (process.env.NODE_ENV === "development") {
				console.log(`[analytics:noop] page "${name}"`, properties);
			}
		}),
	reset: () =>
		Effect.sync(() => {
			if (process.env.NODE_ENV === "development") {
				console.log("[analytics:noop] reset");
			}
		}),
});
