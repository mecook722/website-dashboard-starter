import { AppConfigLive } from "@repo/config";
import { Email, EmailLive } from "@repo/email";
import type { JobHandler } from "@repo/jobs";
import { Effect, Layer } from "effect";

// Email layer for handlers that send mail. Provided per-handler so each handler
// stays `R = never` and runs both on the BullMQ consumer (startJobWorker runs
// handlers with no ambient runtime) and inline (the web producer's registered
// handler). Core mode resolves to ConsoleEmailLive.
const EmailLayer = EmailLive.pipe(Layer.provide(AppConfigLive));

/**
 * Effect handlers keyed by job type. The BullMQ worker validates each job's
 * payload against the shared registry before dispatching to the handler here.
 */
export const workerHandlers: Record<string, JobHandler> = {
	"send-welcome-email": (data) =>
		Effect.sync(() => {
			console.log(`[worker] Processing send-welcome-email for ${data.email}`);
		}),

	// Acknowledges a submitted feedback by emailing the sender. Follows the
	// weekly.ts pattern: yield* Email, then Effect.catchAll -> log a warning so a
	// missing/failing email provider (Core mode uses ConsoleEmailLive) never
	// crashes the job. Payload is validated against the registry upstream, so
	// `data.email` is a string here.
	"send-feedback-ack": (data) =>
		Effect.gen(function* () {
			const email = yield* Email;
			const to = String(data.email);
			yield* email
				.send({
					to,
					subject: "Thanks for your feedback",
					html: "<p>Thanks for sending us your feedback — we've received it.</p>",
				})
				.pipe(
					Effect.catchAll((error) =>
						Effect.logWarning(`[worker:feedback-ack] send skipped: ${error.message}`),
					),
				);
		}).pipe(Effect.provide(EmailLayer)),
};
