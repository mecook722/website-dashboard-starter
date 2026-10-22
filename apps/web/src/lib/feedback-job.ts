import { AppConfigLive } from "@repo/config";
import { Email, EmailLive } from "@repo/email";
import type { JobHandler } from "@repo/jobs";
import { Effect, Layer } from "effect";

// Inline handler for `send-feedback-ack`, registered by the feedback action so
// Core-mode (Inline) job execution has something to run in the web process. The
// Redis/BullMQ path uses the worker's own `workerHandlers` instead — this is the
// producer-side twin, kept `R = never` (self-provides Email) so it runs under
// the Inline executor, which has no ambient runtime.
//
// Core mode resolves Email to ConsoleEmailLive, so the ack is a console log with
// no email provider configured.
const EmailLayer = EmailLive.pipe(Layer.provide(AppConfigLive));

export const feedbackHandler: JobHandler = (data) =>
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
					Effect.logWarning(`[feedback-ack] send skipped: ${error.message}`),
				),
			);
	}).pipe(Effect.provide(EmailLayer));
