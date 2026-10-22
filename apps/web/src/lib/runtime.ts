import { AnalyticsLive } from "@repo/analytics";
import { AppConfigLive } from "@repo/config";
import { EmailLive } from "@repo/email";
import { FeatureFlagsLive } from "@repo/flags";
import { JobsLive } from "@repo/jobs";
import { ObservabilityLive } from "@repo/observability";
import { RateLimitLive } from "@repo/ratelimit";
import { StorageLive } from "@repo/storage";
import { Layer, ManagedRuntime } from "effect";

// All service layers depend on AppConfig — provide it as the foundation
const ServicesLayer = Layer.mergeAll(
	AnalyticsLive,
	FeatureFlagsLive,
	ObservabilityLive,
	EmailLive,
	StorageLive,
	JobsLive,
	RateLimitLive,
);

export const AppLayer = ServicesLayer.pipe(Layer.provide(AppConfigLive));

/**
 * Union of every service the app runtime provides — the widest requirement
 * channel an effect run through `AppRuntime` (e.g. via `runAction`) may have.
 */
export type Services = Layer.Layer.Success<typeof AppLayer>;

export const AppRuntime = ManagedRuntime.make(AppLayer);

// Ensure Effect finalizers (e.g. PostHog client.shutdown) run on all shutdown paths
if (typeof process !== "undefined") {
	let disposing = false;

	const gracefulShutdown = (signal: string) => {
		if (disposing) return;
		disposing = true;
		console.log(`[runtime] ${signal} received, disposing...`);
		AppRuntime.dispose()
			.then(() => {
				console.log("[runtime] Disposed successfully");
				process.exit(0);
			})
			.catch((err: unknown) => {
				console.error("[runtime] Dispose failed:", err);
				process.exit(1);
			});
	};

	process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));
	process.on("SIGINT", () => gracefulShutdown("SIGINT"));
	process.on("beforeExit", () => gracefulShutdown("beforeExit"));
}
