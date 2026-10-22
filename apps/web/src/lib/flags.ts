import { type FeatureFlag, FeatureFlags } from "@repo/flags";
import { Effect } from "effect";
import { AppRuntime } from "./runtime";

/**
 * Read a feature flag from a Server Component. Runs through the app runtime, so it uses the same
 * resolved FeatureFlags layer as the rest of the app (PostHog when configured, static defaults in
 * Core mode). Keep flag reads server-side and pass the result to client components as a prop.
 */
export function getFlag(flag: FeatureFlag): Promise<boolean> {
	return AppRuntime.runPromise(Effect.flatMap(FeatureFlags, (flags) => flags.isEnabled(flag)));
}
