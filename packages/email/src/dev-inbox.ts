import { render } from "@react-email/render";
import { prisma } from "@repo/db";
import { Effect, Layer } from "effect";
import { Email, EmailError } from "./service";

/**
 * Local-dev email transport: persists every email to the `DevEmail` table AND logs it, so the
 * `/dev/emails` inbox page and `/api/dev/latest-otp` can surface OTP codes without a real inbox.
 *
 * Selected by `resolveEmailLayer` only when `NODE_ENV !== "production"` and no real transport
 * (SMTP/Resend) is configured — it must NEVER run in production (it writes email bodies to the DB
 * in the clear). Both readers are additionally hard-gated to non-production.
 */
export const DevInboxEmailLive = Layer.succeed(Email, {
	send: (options) =>
		Effect.gen(function* () {
			const to = Array.isArray(options.to) ? options.to.join(", ") : options.to;
			const html =
				options.html ??
				(options.react
					? yield* Effect.tryPromise({
							try: () => render(options.react),
							catch: (error) =>
								new EmailError({
									message: error instanceof Error ? error.message : "Failed to render email",
								}),
						})
					: "");

			console.log("──────────────────────────────────────");
			console.log(`[email:dev-inbox] To: ${to}  Subject: ${options.subject}`);
			console.log("  → captured to DevEmail; view at /dev/emails");
			console.log("──────────────────────────────────────");

			const record = yield* Effect.tryPromise({
				try: () => prisma.devEmail.create({ data: { to, subject: options.subject, html } }),
				catch: (error) =>
					new EmailError({
						message: error instanceof Error ? error.message : "Failed to capture dev email",
					}),
			});
			return { id: record.id };
		}),
});
