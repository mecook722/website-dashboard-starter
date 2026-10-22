import { Effect, Layer } from "effect";
import { Resend } from "resend";
import { Email, EmailError } from "./service";

export const ResendEmailLive = (apiKey: string, defaultFrom?: string) => {
	const resend = new Resend(apiKey);

	return Layer.succeed(Email, {
		send: (options) =>
			Effect.tryPromise({
				try: async () => {
					const { data, error } = await resend.emails.send({
						from: options.from || defaultFrom || "noreply@example.com",
						to: Array.isArray(options.to) ? options.to : [options.to],
						subject: options.subject,
						html: options.html,
						react: options.react,
					});
					if (error) {
						throw new Error(error.message);
					}
					return { id: data?.id || "unknown" };
				},
				catch: (error) =>
					new EmailError({
						message: error instanceof Error ? error.message : "Failed to send email",
					}),
			}),
	});
};
