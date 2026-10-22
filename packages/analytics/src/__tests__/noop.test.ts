import { Effect } from "effect";
import { describe, expect, it } from "vitest";
import { NoopAnalyticsLive } from "../noop";
import { Analytics } from "../service";

describe("NoopAnalyticsLive", () => {
	it("identify does not throw", async () => {
		const program = Effect.gen(function* () {
			const analytics = yield* Analytics;
			yield* analytics.identify("user-1", { name: "Test" });
		});

		await Effect.runPromise(program.pipe(Effect.provide(NoopAnalyticsLive)));
	});

	it("track does not throw", async () => {
		const program = Effect.gen(function* () {
			const analytics = yield* Analytics;
			yield* analytics.track("feedback_submitted", { surface: "dashboard" });
		});

		await Effect.runPromise(program.pipe(Effect.provide(NoopAnalyticsLive)));
	});

	it("page does not throw", async () => {
		const program = Effect.gen(function* () {
			const analytics = yield* Analytics;
			yield* analytics.page("Home");
		});

		await Effect.runPromise(program.pipe(Effect.provide(NoopAnalyticsLive)));
	});

	it("reset does not throw", async () => {
		const program = Effect.gen(function* () {
			const analytics = yield* Analytics;
			yield* analytics.reset();
		});

		await Effect.runPromise(program.pipe(Effect.provide(NoopAnalyticsLive)));
	});
});
