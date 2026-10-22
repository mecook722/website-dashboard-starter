import { AppConfig, AppConfigLive, isActiveValue } from "@repo/config";
import { startJobWorker } from "@repo/jobs";
import { Observability, ObservabilityLive } from "@repo/observability";
import { Cause, Effect, Layer } from "effect";
import { workerHandlers } from "./handlers";

// Long-running jobs consumer. With REDIS_URL set it drains the BullMQ
// "starter-jobs" queue and keeps running; without it (Core mode) jobs run inline
// in the producing process, so there is nothing to consume and the worker exits.
// The Railway weekly schedule is a separate entrypoint (cron-weekly.ts).

const main = Effect.gen(function* () {
	const config = yield* AppConfig;
	const redisUrl = config.env.REDIS_URL;

	if (!isActiveValue(redisUrl)) {
		console.log("[worker] No REDIS_URL set — jobs run inline; nothing to consume. Exiting.");
		return;
	}

	const worker = startJobWorker({ redisUrl, handlers: workerHandlers });
	console.log("[worker] BullMQ consumer draining 'starter-jobs'");

	let closing = false;
	const shutdown = (signal: string) => {
		if (closing) return;
		closing = true;
		console.log(`[worker] ${signal} received, closing...`);
		worker
			.close()
			.then(() => process.exit(0))
			.catch((err: unknown) => {
				console.error("[worker] Close failed:", err);
				process.exit(1);
			});
	};

	process.on("SIGTERM", () => shutdown("SIGTERM"));
	process.on("SIGINT", () => shutdown("SIGINT"));
});

// Route a startup failure to observability (with worker context) in addition to
// the console line. In Core mode ObservabilityLive is ConsoleObservabilityLive,
// so this stays a console log locally and adds no hard dependency.
const program = main.pipe(
	Effect.catchAllCause((cause) =>
		Effect.gen(function* () {
			const squashed: unknown = Cause.squash(cause);
			console.error("[worker] Failed to start:", squashed);
			const observability = yield* Observability;
			const error = squashed instanceof Error ? squashed : new Error(String(squashed));
			yield* observability.captureException(error, { worker: "jobs-consumer" }).pipe(Effect.ignore);
			return yield* Effect.failCause(cause);
		}),
	),
);

// AppConfig underpins both the program (main) and ObservabilityLive.
const WorkerLayer = Layer.mergeAll(AppConfigLive, ObservabilityLive).pipe(
	Layer.provideMerge(AppConfigLive),
);

Effect.runPromise(program.pipe(Effect.provide(WorkerLayer))).catch(() => {
	process.exit(1);
});
