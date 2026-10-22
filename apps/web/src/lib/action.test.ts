import { Analytics } from "@repo/analytics";
import { Observability } from "@repo/observability";
import { Data, Effect, Layer, ManagedRuntime } from "effect";
import * as v from "valibot";
import { describe, expect, it } from "vitest";
import { runActionWith, runValidatedActionWith } from "./action";

// A tagged domain error — the kind of expected failure a server action returns.
class NotFoundError extends Data.TaggedError("NotFoundError")<{ message: string }> {}

// Recording Observability stub: captures calls to captureException so tests can
// assert whether a failure reached observability (defects) or not (domain errors).
function recordingObservability() {
	const captured: Array<{ error: Error; context?: Record<string, unknown> }> = [];
	const layer = Layer.succeed(Observability, {
		captureException: (error, context) =>
			Effect.sync(() => {
				captured.push({ error, context });
			}),
		captureMessage: () => Effect.void,
		setUser: () => Effect.void,
		flush: () => Effect.void,
	});
	return { captured, layer };
}

// Build a runPromise bound to a runtime that provides the recording stub.
function testRunner() {
	const { captured, layer } = recordingObservability();
	const runtime = ManagedRuntime.make(layer);
	return { captured, runPromise: runtime.runPromise, dispose: () => runtime.dispose() };
}

describe("runAction", () => {
	it("returns ok on success", async () => {
		const { runPromise, captured } = testRunner();
		const result = await runActionWith(runPromise, "getThing", Effect.succeed({ id: "1" }));
		expect(result).toEqual({ ok: true, data: { id: "1" } });
		expect(captured).toHaveLength(0);
	});

	it("maps a tagged error to its _tag and does NOT capture it", async () => {
		const { runPromise, captured } = testRunner();
		const result = await runActionWith(
			runPromise,
			"getThing",
			Effect.fail(new NotFoundError({ message: "no such thing" })),
		);
		expect(result).toEqual({
			ok: false,
			error: { code: "NotFoundError", message: "no such thing" },
		});
		expect(captured).toHaveLength(0);
	});

	it("captures a defect once and returns a generic InternalError", async () => {
		const { runPromise, captured } = testRunner();
		const boom = new Error("secret internal detail");
		const result = await runActionWith(runPromise, "getThing", Effect.die(boom));
		expect(result.ok).toBe(false);
		if (result.ok) throw new Error("expected failure");
		expect(result.error.code).toBe("InternalError");
		// Generic copy — never leaks the internal message.
		expect(result.error.message).not.toContain("secret internal detail");
		expect(captured).toHaveLength(1);
		expect(captured[0].context).toEqual({ action: "getThing" });
	});

	it("runs an effect requiring services beyond Observability (widened R channel)", async () => {
		const { captured, layer: obsLayer } = recordingObservability();
		const tracked: string[] = [];
		const analyticsStub = Layer.succeed(Analytics, {
			identify: () => Effect.void,
			track: (event) =>
				Effect.sync(() => {
					tracked.push(event);
				}),
			page: () => Effect.void,
			reset: () => Effect.void,
		});
		const runtime = ManagedRuntime.make(Layer.merge(obsLayer, analyticsStub));

		// Effect requires Analytics — a service other than Observability. Before the
		// requirement channel was widened this did not type-check through runAction.
		const effect = Effect.gen(function* () {
			const analytics = yield* Analytics;
			yield* analytics.track("feedback_submitted", { surface: "test" });
			return "done";
		});

		const result = await runActionWith(runtime.runPromise, "submitFeedback", effect);
		expect(result).toEqual({ ok: true, data: "done" });
		expect(tracked).toEqual(["feedback_submitted"]);
		expect(captured).toHaveLength(0);
		await runtime.dispose();
	});

	it("captures a thrown (non-Error) defect and still returns InternalError", async () => {
		const { runPromise, captured } = testRunner();
		const result = await runActionWith(
			runPromise,
			"getThing",
			Effect.sync(() => {
				throw "string defect";
			}),
		);
		expect(result.ok).toBe(false);
		expect(captured).toHaveLength(1);
	});
});

describe("runValidatedAction", () => {
	const schema = v.object({ email: v.pipe(v.string(), v.email()) });

	it("parses input and runs the effect on success", async () => {
		const { runPromise, captured } = testRunner();
		const result = await runValidatedActionWith(
			runPromise,
			"submit",
			schema,
			{ email: "a@b.com" },
			(input) => Effect.succeed(input.email.toUpperCase()),
		);
		expect(result).toEqual({ ok: true, data: "A@B.COM" });
		expect(captured).toHaveLength(0);
	});

	it("returns ValidationError on invalid input and does NOT capture", async () => {
		const { runPromise, captured } = testRunner();
		const result = await runValidatedActionWith(
			runPromise,
			"submit",
			schema,
			{ email: "not-an-email" },
			(input) => Effect.succeed(input.email),
		);
		expect(result.ok).toBe(false);
		if (result.ok) throw new Error("expected failure");
		expect(result.error.code).toBe("ValidationError");
		expect(captured).toHaveLength(0);
	});
});
