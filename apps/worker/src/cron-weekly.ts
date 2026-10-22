import { AppConfigLive } from "@repo/config";
import { EmailLive } from "@repo/email";
import { JobsLive } from "@repo/jobs";
import { Observability, ObservabilityLive } from "@repo/observability";
import { Cause, Effect, Layer, ManagedRuntime } from "effect";
import { runWeekly } from "./weekly";

// One-shot Cron entrypoint. Railway invokes this on the schedule declared in
// `apps/worker/railway.json` (`cronSchedule`). The process boots the Effect
// runtime, runs the job to completion, disposes layers, and exits with a
// status code. With `restartPolicyType: NEVER` on the Railway service, a
// clean exit does NOT trigger a restart loop.

const ServicesLayer = Layer.mergeAll(JobsLive, EmailLive, ObservabilityLive);
const WorkerLayer = ServicesLayer.pipe(Layer.provide(AppConfigLive));

const runtime = ManagedRuntime.make(WorkerLayer);

// SIGTERM/SIGINT handling. Railway may signal the container mid-run (e.g.
// during a redeploy or because the schedule overlap policy decided this
// run should bow out). We dispose layers and exit non-zero so the next
// scheduled invocation sees a clean slate.
let disposing = false;
const gracefulShutdown = (signal: string) => {
	if (disposing) return;
	disposing = true;
	console.log(`[worker:cron-weekly] ${signal} received, disposing...`);
	runtime
		.dispose()
		.catch(() => {})
		.finally(() => process.exit(1));
};
process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));
process.on("SIGINT", () => gracefulShutdown("SIGINT"));

const program = runWeekly.pipe(
	Effect.catchAllCause((cause) =>
		Effect.gen(function* () {
			// Keep the structured log line, and additionally route the failure to
			// observability with cron context. In Core mode ObservabilityLive falls
			// back to ConsoleObservabilityLive, so this is a console log locally.
			yield* Effect.logError(`[worker:cron-weekly] failed: ${cause}`);
			const observability = yield* Observability;
			const squashed: unknown = Cause.squash(cause);
			const error = squashed instanceof Error ? squashed : new Error(String(squashed));
			yield* observability
				.captureException(error, { job: "weekly", cron: "cron-weekly" })
				.pipe(Effect.ignore);
			return yield* Effect.failCause(cause);
		}),
	),
);

runtime
	.runPromise(program)
	.then(async () => {
		if (disposing) return;
		await runtime.dispose();
		process.exit(0);
	})
	.catch(async (error: unknown) => {
		if (disposing) return;
		console.error("[worker:cron-weekly] failed:", error);
		await runtime.dispose().catch(() => {});
		process.exit(1);
	});
