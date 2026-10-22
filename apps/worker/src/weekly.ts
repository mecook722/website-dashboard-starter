import { Email } from "@repo/email";
import { Effect } from "effect";

// Shared job logic used by both the long-running dev wrapper (`index.ts`) and
// the one-shot Cron entrypoint (`cron-weekly.ts`). Keep job bodies idempotent
// so a duplicate Railway Cron invocation (or a retry after a crash) never
// produces user-visible duplicate work.
//
// Idempotency contract (enforce in your own job code):
// - Email sends guarded by a unique constraint on (recipientId, kind, period).
// - `updateMany` on rows already at the target state is a no-op (affects 0 rows).
// - Any external side effect should carry a deterministic key for dedup.

export const runWeekly = Effect.gen(function* () {
	const email = yield* Email;

	// Example: a weekly digest send. Replace with your own logic.
	// The unique-constraint pattern means re-running the same period is safe.
	yield* Effect.logInfo("[worker:weekly] starting weekly job");

	// Pretend we found one recipient. In a real job this would be a DB query
	// scoped to "haven't received this period's digest yet".
	yield* email
		.send({
			to: "noreply@example.com",
			subject: "Weekly digest",
			html: "<p>Weekly digest body.</p>",
		})
		.pipe(
			Effect.catchAll((error) =>
				Effect.logWarning(`[worker:weekly] send skipped: ${error.message}`),
			),
		);

	yield* Effect.logInfo("[worker:weekly] complete");
});
