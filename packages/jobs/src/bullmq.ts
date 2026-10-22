import { Queue, Worker } from "bullmq";
import { Effect, Layer } from "effect";
import { Redis } from "ioredis";
import { parseJobData } from "./registry";
import { JobError, type JobHandler, Jobs } from "./service";

const QUEUE_NAME = "starter-jobs";

// BullMQ requires its blocking connections to not cap retries per request.
const connectionOptions = { maxRetriesPerRequest: null } as const;

/**
 * BullMQ/Redis jobs producer. Enqueues onto the shared "starter-jobs" queue with
 * a retry/backoff policy; the worker process (see {@link startJobWorker}) drains
 * and executes. The Redis connection + queue are closed when the layer's scope
 * ends. Handler registration is a no-op here — handlers live on the worker side.
 */
export const BullMQRedisJobsLive = (redisUrl: string) =>
	Layer.scoped(
		Jobs,
		Effect.gen(function* () {
			const connection = new Redis(redisUrl, connectionOptions);
			const queue = new Queue(QUEUE_NAME, { connection });

			yield* Effect.addFinalizer(() =>
				Effect.promise(async () => {
					await queue.close();
					await connection.quit();
				}),
			);

			return {
				enqueue: (job) =>
					Effect.tryPromise({
						try: () =>
							queue.add(job.type, job.data, {
								attempts: 3,
								backoff: { type: "exponential", delay: 1000 },
							}),
						catch: (error) =>
							new JobError({
								message: error instanceof Error ? error.message : "Failed to enqueue job",
							}),
					}).pipe(Effect.asVoid),

				registerHandler: (_type, _handler) =>
					Effect.sync(() => {
						console.log(
							"[jobs:bullmq] Handler registration happens on the worker process (startJobWorker)",
						);
					}),
			};
		}),
	);

export interface JobWorkerHandle {
	readonly close: () => Promise<void>;
}

/**
 * Start a BullMQ worker that drains "starter-jobs", validates each job's payload
 * against the registry, and runs the matching Effect handler. A thrown error
 * (unknown type, bad payload, or a failed handler Effect) becomes a failed job
 * so BullMQ applies its retry policy. Returns a handle to close on shutdown.
 */
export function startJobWorker(opts: {
	redisUrl: string;
	handlers: Record<string, JobHandler>;
	concurrency?: number;
}): JobWorkerHandle {
	const connection = new Redis(opts.redisUrl, connectionOptions);
	const worker = new Worker(
		QUEUE_NAME,
		async (job) => {
			const handler = opts.handlers[job.name];
			if (!handler) {
				throw new Error(`No handler registered for job type "${job.name}"`);
			}
			const data = parseJobData(job.name, job.data);
			await Effect.runPromise(handler(data));
		},
		{ connection, concurrency: opts.concurrency ?? 5 },
	);

	return {
		close: async () => {
			await worker.close();
			await connection.quit();
		},
	};
}
