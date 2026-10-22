import { Effect } from "effect";
import { describe, expect, it } from "vitest";
import { isEventName, parseEventProperties } from "../events";
import { NoopAnalyticsLive } from "../noop";
import { Analytics } from "../service";

describe("event registry", () => {
	it("recognizes registered event names", () => {
		expect(isEventName("user_signed_up")).toBe(true);
		expect(isEventName("nope")).toBe(false);
	});

	it("parses a valid payload", () => {
		expect(parseEventProperties("user_signed_up", { method: "email", plan_tier: "free" })).toEqual({
			method: "email",
			plan_tier: "free",
		});
	});

	it("throws on an unknown event name", () => {
		expect(() => parseEventProperties("unknown_event", {})).toThrow(
			'Unknown analytics event "unknown_event"',
		);
	});

	it("throws on a payload that does not match the schema", () => {
		expect(() => parseEventProperties("user_signed_up", { method: "carrier-pigeon" })).toThrow();
		expect(() => parseEventProperties("user_signed_up", {})).toThrow();
		expect(() =>
			parseEventProperties("feedback_submitted", { surface: "dashboard", rating: 9 }),
		).toThrow();
	});

	it("accepts an event with only its required properties", () => {
		expect(parseEventProperties("feedback_submitted", { surface: "dashboard" })).toEqual({
			surface: "dashboard",
		});
	});
});

describe("typed track through the noop layer", () => {
	it("emits a declared event with a typed payload", async () => {
		const program = Effect.gen(function* () {
			const analytics = yield* Analytics;
			yield* analytics.track("user_signed_up", { method: "google", plan_tier: "pro" });
		});

		await Effect.runPromise(program.pipe(Effect.provide(NoopAnalyticsLive)));
	});
});
