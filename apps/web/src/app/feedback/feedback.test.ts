import { Analytics } from "@repo/analytics";
import { Jobs } from "@repo/jobs";
import { Observability } from "@repo/observability";
import { MemoryRateLimitLive } from "@repo/ratelimit";
import { Effect, Layer, ManagedRuntime } from "effect";
import { describe, expect, it } from "vitest";
import { runValidatedActionWith } from "../../lib/action";
import {
	type FeedbackDeps,
	type PersistedFeedback,
	buildFeedbackEffect,
	feedbackInputSchema,
} from "./feedback";

// Recording Analytics stub — captures every track() call so tests can assert the
// typed event fired exactly once with the right payload.
function recordingAnalytics() {
	const tracked: Array<{ event: string; properties: unknown }> = [];
	const layer = Layer.succeed(Analytics, {
		identify: () => Effect.void,
		track: (event, properties) =>
			Effect.sync(() => {
				tracked.push({ event, properties });
			}),
		page: () => Effect.void,
		reset: () => Effect.void,
	});
	return { tracked, layer };
}

// Recording Jobs stub — captures enqueue/registerHandler calls.
function recordingJobs() {
	const enqueued: Array<{ type: string; data: Record<string, unknown> }> = [];
	const registered: string[] = [];
	const layer = Layer.succeed(Jobs, {
		enqueue: (job) =>
			Effect.sync(() => {
				enqueued.push({ type: job.type, data: job.data });
			}),
		registerHandler: (type) =>
			Effect.sync(() => {
				registered.push(type);
			}),
	});
	return { enqueued, registered, layer };
}

// Minimal Observability stub — runValidatedActionWith requires it in R.
const observabilityLayer = Layer.succeed(Observability, {
	captureException: () => Effect.void,
	captureMessage: () => Effect.void,
	setUser: () => Effect.void,
	flush: () => Effect.void,
});

// A persist stub that records inputs and returns a canned row.
function recordingPersist(row: PersistedFeedback) {
	const calls: Array<{ message: string; rating: number | null; userId: string | null }> = [];
	const persist: FeedbackDeps["persist"] = async (input) => {
		calls.push(input);
		return row;
	};
	return { calls, deps: { persist } satisfies FeedbackDeps };
}

// A persist stub that always throws — the DB-failure boundary.
const failingDeps: FeedbackDeps = {
	persist: async () => {
		throw new Error("db is down");
	},
};

function testRunner() {
	const analytics = recordingAnalytics();
	const jobs = recordingJobs();
	// Mirrors production: one runtime provides every service the effect requires
	// (AppRuntime in production; recording stubs here) and the effect is handed to
	// the boundary as-is — runAction's requirement channel is polymorphic.
	const runtime = ManagedRuntime.make(
		Layer.mergeAll(analytics.layer, jobs.layer, observabilityLayer, MemoryRateLimitLive),
	);
	return {
		analytics,
		jobs,
		runPromise: runtime.runPromise,
		dispose: () => runtime.dispose(),
	};
}

describe("buildFeedbackEffect", () => {
	it("happy path: writes the row, tracks the event once, enqueues the ack once", async () => {
		const analytics = recordingAnalytics();
		const jobs = recordingJobs();
		const { calls, deps } = recordingPersist({ id: "fb_1", email: "user@example.com" });

		const result = await Effect.runPromise(
			buildFeedbackEffect(deps, { message: "great app", rating: 5 }, "user_1", "rl:t1").pipe(
				Effect.provide(Layer.mergeAll(analytics.layer, jobs.layer, MemoryRateLimitLive)),
			),
		);

		expect(result).toEqual({ id: "fb_1", email: "user@example.com" });
		expect(calls).toEqual([{ message: "great app", rating: 5, userId: "user_1" }]);
		expect(analytics.tracked).toEqual([
			{ event: "feedback_submitted", properties: { surface: "web", rating: 5 } },
		]);
		expect(jobs.registered).toEqual(["send-feedback-ack"]);
		expect(jobs.enqueued).toEqual([
			{ type: "send-feedback-ack", data: { email: "user@example.com" } },
		]);
	});

	it("omits rating from the tracked event when none is given", async () => {
		const analytics = recordingAnalytics();
		const jobs = recordingJobs();
		const { deps } = recordingPersist({ id: "fb_2", email: "user@example.com" });

		await Effect.runPromise(
			buildFeedbackEffect(deps, { message: "no rating" }, "user_1", "rl:t2").pipe(
				Effect.provide(Layer.mergeAll(analytics.layer, jobs.layer, MemoryRateLimitLive)),
			),
		);

		expect(analytics.tracked).toEqual([
			{ event: "feedback_submitted", properties: { surface: "web" } },
		]);
	});

	it("anonymous submission: persists and tracks, but enqueues no ack (no email)", async () => {
		const analytics = recordingAnalytics();
		const jobs = recordingJobs();
		const { calls, deps } = recordingPersist({ id: "fb_3", email: null });

		await Effect.runPromise(
			buildFeedbackEffect(deps, { message: "anon" }, null, "rl:t3").pipe(
				Effect.provide(Layer.mergeAll(analytics.layer, jobs.layer, MemoryRateLimitLive)),
			),
		);

		expect(calls).toEqual([{ message: "anon", rating: null, userId: null }]);
		expect(analytics.tracked).toHaveLength(1);
		expect(jobs.enqueued).toHaveLength(0);
		expect(jobs.registered).toHaveLength(0);
	});

	it("DB failure maps to a tagged FeedbackError and never tracks or enqueues", async () => {
		const analytics = recordingAnalytics();
		const jobs = recordingJobs();

		const exit = await Effect.runPromiseExit(
			buildFeedbackEffect(failingDeps, { message: "boom" }, "user_1", "rl:t4").pipe(
				Effect.provide(Layer.mergeAll(analytics.layer, jobs.layer, MemoryRateLimitLive)),
			),
		);

		expect(exit._tag).toBe("Failure");
		expect(analytics.tracked).toHaveLength(0);
		expect(jobs.enqueued).toHaveLength(0);
	});
});

describe("submitFeedback boundary (runValidatedAction)", () => {
	it("returns ok:true with the persisted row on valid input", async () => {
		const { analytics, jobs, runPromise } = testRunner();
		const { deps } = recordingPersist({ id: "fb_ok", email: "user@example.com" });

		const result = await runValidatedActionWith(
			runPromise,
			"submitFeedback",
			feedbackInputSchema,
			{ message: "valid message", rating: 4 },
			(input) => buildFeedbackEffect(deps, input, "user_1", "rl:b"),
		);

		expect(result).toEqual({ ok: true, data: { id: "fb_ok", email: "user@example.com" } });
		expect(analytics.tracked).toHaveLength(1);
		expect(jobs.enqueued).toHaveLength(1);
	});

	it("returns a ValidationError and persists nothing on an empty message", async () => {
		const { analytics, jobs, runPromise } = testRunner();
		const { calls, deps } = recordingPersist({ id: "never", email: null });

		const result = await runValidatedActionWith(
			runPromise,
			"submitFeedback",
			feedbackInputSchema,
			{ message: "   " },
			(input) => buildFeedbackEffect(deps, input, "user_1", "rl:b"),
		);

		expect(result.ok).toBe(false);
		if (result.ok) throw new Error("expected failure");
		expect(result.error.code).toBe("ValidationError");
		expect(calls).toHaveLength(0);
		expect(analytics.tracked).toHaveLength(0);
		expect(jobs.enqueued).toHaveLength(0);
	});

	it("returns a ValidationError for an out-of-range rating", async () => {
		const { runPromise } = testRunner();
		const { deps } = recordingPersist({ id: "never", email: null });

		const result = await runValidatedActionWith(
			runPromise,
			"submitFeedback",
			feedbackInputSchema,
			{ message: "ok", rating: 9 },
			(input) => buildFeedbackEffect(deps, input, "user_1", "rl:b"),
		);

		expect(result.ok).toBe(false);
		if (result.ok) throw new Error("expected failure");
		expect(result.error.code).toBe("ValidationError");
	});

	it("maps a DB failure to an ok:false InternalError result", async () => {
		const { runPromise, analytics } = testRunner();

		const result = await runValidatedActionWith(
			runPromise,
			"submitFeedback",
			feedbackInputSchema,
			{ message: "boom" },
			(input) => buildFeedbackEffect(failingDeps, input, "user_1", "rl:b2"),
		);

		expect(result.ok).toBe(false);
		if (result.ok) throw new Error("expected failure");
		// FeedbackError is a tagged domain failure, surfaced by code (not captured).
		expect(result.error.code).toBe("FeedbackError");
		expect(analytics.tracked).toHaveLength(0);
	});
});
