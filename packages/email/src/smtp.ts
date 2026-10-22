import { render } from "@react-email/render";
import { Effect, Layer } from "effect";
import nodemailer from "nodemailer";
import { Email, EmailError, type SendEmailOptions } from "./service";

/**
 * SMTP transport layer. Used in local dev (kickoff --email) to deliver mail to
 * Mailpit over plain SMTP, and production-capable for any SMTP provider via an
 * `smtps://user:pass@host:port` URL. Resend's `react:` payloads are rendered to
 * HTML here since nodemailer only accepts a string body.
 */
export const SmtpEmailLive = (smtpUrl: string, defaultFrom?: string) =>
	Layer.scoped(
		Email,
		Effect.gen(function* () {
			const transporter = nodemailer.createTransport(smtpUrl);

			yield* Effect.addFinalizer(() => Effect.sync(() => transporter.close()));

			return {
				send: (options: SendEmailOptions) =>
					Effect.tryPromise({
						try: async () => {
							const html =
								options.html ?? (options.react ? await render(options.react) : undefined);
							const info = await transporter.sendMail({
								from: options.from || defaultFrom || "dev@localhost",
								to: Array.isArray(options.to) ? options.to : [options.to],
								subject: options.subject,
								html,
							});
							return { id: info.messageId };
						},
						catch: (error) =>
							new EmailError({
								message: error instanceof Error ? error.message : "Failed to send email",
							}),
					}),
			};
		}),
	);
