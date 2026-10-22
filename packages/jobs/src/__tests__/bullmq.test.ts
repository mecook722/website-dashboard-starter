import { Effect } from "effect";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BullMQRedisJobsLive, startJobWorker } from "../index";
import { type JobError, Jobs } from "../service";

type Processor = (job: { name: string; data: unknown }) => Promise<unknown>;

const mocks = vi.hoisted(() => {
	const queueAdd = vi.fn(async () => ({ id: "job-1" }));
	const queueClose = vi.fn(async () => {});
	const workerClose = vi.fn(async () => {});
	const redisQuit = vi.fn(async () => {});
	const state: { processor?: Processor } = {};
	return {
		queueAdd,
		queueClose,
		workerClose,
		redisQuit,
		getProcessor: () => state.processor,
		Queue: vi.fn(() => ({ add: queueAdd, close: queueClose })),
		Worker: vi.fn((_name: string, processor: Processor) => {
			state.processor = processor;
			return { close: workerClose };
		}),
		Redis: vi.fn(() => ({ quit: redisQuit })),
	};
});

vi.mock("bullmq", () => ({ Queue: mocks.Queue, Worker: mocks.Worker }));
vi.mock("ioredis", () => ({ Redis: mocks.Redis }));

const provideLayer = (program: Effect.Effect<void, JobError, Jobs>) =>
	Effect.runPromiseExit(
		Effect.scoped(program.pipe(Effect.provide(BullMQRedisJobsLive("redis://localhost:6379")))),
	);

afterEach(() => {
	vi.clearAllMocks();
});

describe("BullMQRedisJobsLive", () => {
	it("enqueues onto the shared queue and closes the connection on scope end", async () => {
		const exit = await provideLayer(
			Effect.gen(function* () {
				const jobs = yield* Jobs;
				yield* jobs.enqueue({ type: "send-welcome-email", data: { email: "a@b.com" } });
			}),
		);

		expect(exit._tag).toBe("Success");
		expect(mocks.Queue).toHaveBeenCalledWith("starter-jobs", expect.anything());
		expect(mocks.queueAdd).toHaveBeenCalledWith(
			"send-welcome-email",
			{ email: "a@b.com" },
			expect.objectContaining({ attempts: 3 }),
		);
		expect(mocks.queueClose).toHaveBeenCalled();
		expect(mocks.redisQuit).toHaveBeenCalled();
	});

	it("maps enqueue failures to a JobError", async () => {
		mocks.queueAdd.mockRejectedValueOnce(new Error("redis down"));

		const exit = await provideLayer(
			Effect.gen(function* () {
				const jobs = yield* Jobs;
				yield* jobs.enqueue({ type: "send-welcome-email", data: { email: "a@b.com" } });
			}),
		);

		expect(exit._tag).toBe("Failure");
	});
});

describe("startJobWorker", () => {
	it("validates the payload and dispatches to the registered handler", async () => {
		const handler = vi.fn(() => Effect.void);
		const worker = startJobWorker({
			redisUrl: "redis://localhost:6379",
			handlers: { "send-welcome-email": handler },
		});

		const processor = mocks.getProcessor();
		if (!processor) throw new Error("worker processor not captured");
		await processor({ name: "send-welcome-email", data: { email: "a@b.com" } });

		expect(handler).toHaveBeenCalledWith({ email: "a@b.com" });

		await worker.close();
		expect(mocks.workerClose).toHaveBeenCalled();
	});

	it("rejects an unregistered job type", async () => {
		startJobWorker({ redisUrl: "redis://localhost:6379", handlers: {} });
		const processor = mocks.getProcessor();
		if (!processor) throw new Error("worker processor not captured");

		await expect(processor({ name: "nope", data: {} })).rejects.toThrow(
			'No handler registered for job type "nope"',
		);
	});

	it("rejects a payload that fails registry validation", async () => {
		const handler = vi.fn(() => Effect.void);
		startJobWorker({
			redisUrl: "redis://localhost:6379",
			handlers: { "send-welcome-email": handler },
		});
		const processor = mocks.getProcessor();
		if (!processor) throw new Error("worker processor not captured");

		await expect(processor({ name: "send-welcome-email", data: { email: 123 } })).rejects.toThrow();
		expect(handler).not.toHaveBeenCalled();
	});
});
