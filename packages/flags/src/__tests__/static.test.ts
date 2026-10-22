import { Effect } from "effect";
import { describe, expect, it } from "vitest";
import { FeatureFlags } from "../service";
import { StaticFeatureFlagsLive } from "../static";

describe("StaticFeatureFlagsLive", () => {
	it("returns false for flags with no overrides", async () => {
		const program = Effect.gen(function* () {
			const flags = yield* FeatureFlags;
			return yield* flags.isEnabled("new-dashboard");
		});

		const result = await Effect.runPromise(program.pipe(Effect.provide(StaticFeatureFlagsLive())));
		expect(result).toBe(false);
	});

	it("returns overridden value", async () => {
		const program = Effect.gen(function* () {
			const flags = yield* FeatureFlags;
			return yield* flags.isEnabled("new-dashboard");
		});

		const result = await Effect.runPromise(
			program.pipe(Effect.provide(StaticFeatureFlagsLive({ "new-dashboard": true }))),
		);
		expect(result).toBe(true);
	});

	it("getValue returns default when no override", async () => {
		const program = Effect.gen(function* () {
			const flags = yield* FeatureFlags;
			return yield* flags.getValue("unknown-flag", "fallback");
		});

		const result = await Effect.runPromise(program.pipe(Effect.provide(StaticFeatureFlagsLive())));
		expect(result).toBe("fallback");
	});

	it("getAllFlags returns merged defaults and overrides", async () => {
		const program = Effect.gen(function* () {
			const flags = yield* FeatureFlags;
			return yield* flags.getAllFlags();
		});

		const result = await Effect.runPromise(
			program.pipe(Effect.provide(StaticFeatureFlagsLive({ "beta-features": true }))),
		);
		expect(result["beta-features"]).toBe(true);
		expect(result["new-dashboard"]).toBe(false);
	});
});
