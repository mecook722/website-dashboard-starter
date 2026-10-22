import { Effect, Layer } from "effect";
import { Observability } from "./service";

export const ConsoleObservabilityLive = Layer.succeed(Observability, {
	captureException: (error, context) =>
		Effect.sync(() => {
			console.error("[observability:console] Exception:", error.message, context);
		}),
	captureMessage: (message, level = "info") =>
		Effect.sync(() => {
			const fn =
				level === "error" ? console.error : level === "warning" ? console.warn : console.log;
			fn(`[observability:console] ${level}:`, message);
		}),
	setUser: (user) =>
		Effect.sync(() => {
			console.log("[observability:console] Set user:", user);
		}),
	flush: () => Effect.void,
});
