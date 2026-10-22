import { Effect } from "effect";
import { describe, expect, it, vi } from "vitest";
import { InlineJobsLive } from "../inline";
import { JobError, Jobs } from "../service";

describe("InlineJobsLive", () => {
	it("executes registered handler inline", async () => {
		const handler = vi.fn(() => Effect.void);

		const program = Effect.gen(function* () {
			const jobs = yield* Jobs;

			yield* jobs.registerHandler("test-job", handler);
			yield* jobs.enqueue({ type: "test-job", data: { foo: "bar" } });
		});

		await Effect.runPromise(program.pipe(Effect.provide(InlineJobsLive)));
		expect(handler).toHaveBeenCalledWith({ foo: "bar" });
	});

	it("fails with JobError when no handler registered", async () => {
		const program = Effect.gen(function* () {
			const jobs = yield* Jobs;
			yield* jobs.enqueue({ type: "unknown-job", data: {} });
		});

		const result = await Effect.runPromiseExit(program.pipe(Effect.provide(InlineJobsLive)));
		expect(result._tag).toBe("Failure");
	});

	it("propagates handler failure as JobError", async () => {
		const failingHandler = () => Effect.fail(new JobError({ message: "handler broke" }));

		const program = Effect.gen(function* () {
			const jobs = yield* Jobs;
			yield* jobs.registerHandler("fail-job", failingHandler);
			yield* jobs.enqueue({ type: "fail-job", data: {} });
		});

		const result = await Effect.runPromiseExit(program.pipe(Effect.provide(InlineJobsLive)));
		expect(result._tag).toBe("Failure");
	});
});
