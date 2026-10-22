import { AppConfig, type Env, isActiveValue } from "@repo/config";
import { Effect, Layer } from "effect";
import { ConsoleEmailLive } from "./console";
import { DevInboxEmailLive } from "./dev-inbox";
import { ResendEmailLive } from "./resend";
import type { Email } from "./service";
import { SmtpEmailLive } from "./smtp";

export { Email, EmailError, type SendEmailOptions } from "./service";
export { ConsoleEmailLive } from "./console";
export { DevInboxEmailLive } from "./dev-inbox";
export { ResendEmailLive } from "./resend";
export { SmtpEmailLive } from "./smtp";
export { WelcomeEmail } from "./templates/welcome";
export { OtpEmail, type OtpPurpose } from "./templates/otp";

/**
 * Chooses the email transport by precedence: an explicit SMTP_URL (local Mailpit
 * or any SMTP provider) wins, then a real Resend API key. With no real transport,
 * local dev captures to the DevEmail table (dev inbox) while production falls back
 * to console logging. All branches gate on `isActiveValue` so a generated placeholder
 * never activates a real transport — in particular a fake key can never reach Resend.
 */
export function resolveEmailLayer(env: Env): Layer.Layer<Email> {
	const smtpUrl = env.SMTP_URL;
	if (isActiveValue(smtpUrl)) {
		return SmtpEmailLive(smtpUrl, env.EMAIL_FROM);
	}
	const apiKey = env.RESEND_API_KEY;
	if (isActiveValue(apiKey)) {
		return ResendEmailLive(apiKey, env.EMAIL_FROM);
	}
	// No real transport. Capture to the dev inbox locally; never write email bodies to the
	// DB in production — fall back to console there.
	if (env.NODE_ENV !== "production") {
		return DevInboxEmailLive;
	}
	return ConsoleEmailLive;
}

export const EmailLive: Layer.Layer<Email, never, AppConfig> = Layer.unwrapEffect(
	Effect.gen(function* () {
		const config = yield* AppConfig;
		return resolveEmailLayer(config.env);
	}),
);
