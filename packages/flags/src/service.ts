import { Context, type Effect } from "effect";

export type FeatureFlag = "new-dashboard" | "beta-features";

export class FeatureFlags extends Context.Tag("FeatureFlags")<
	FeatureFlags,
	{
		readonly isEnabled: (flag: FeatureFlag) => Effect.Effect<boolean>;
		readonly getValue: <T = unknown>(flag: string, defaultValue: T) => Effect.Effect<T>;
		readonly getAllFlags: () => Effect.Effect<Record<string, boolean | string>>;
	}
>() {}
