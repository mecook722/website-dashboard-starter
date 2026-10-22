import { AppConfigLive } from "@repo/config";
import { Email, EmailLive, OtpEmail, type OtpPurpose } from "@repo/email";
import { Effect, Layer, ManagedRuntime } from "effect";

/**
 * Auth sends its own transactional email (OTP codes) through `@repo/email`. Better Auth's
 * `sendVerificationOTP` is a plain async callback that runs outside any app request/runtime, so
 * auth owns a small dedicated runtime: `EmailLive` over `AppConfig`, which resolves the same
 * transport the app does (SMTP → Resend → dev inbox/console). In Core mode that's the dev
 * inbox/console, so the OTP is captured/logged locally with zero extra config.
 */
const AuthEmailRuntime = ManagedRuntime.make(EmailLive.pipe(Layer.provide(AppConfigLive)));

const SUBJECTS: Record<OtpPurpose, string> = {
	"sign-in": "Your sign-in code",
	"email-verification": "Verify your email",
	"forget-password": "Reset your password",
	"change-email": "Confirm your new email",
};

/**
 * Send an OTP email. Best-effort: a transport failure is logged, never thrown, so a flaky email
 * provider can't take down the auth endpoint. Returns a promise Better Auth can await.
 */
export function sendOtpEmail(to: string, otp: string, purpose: OtpPurpose): Promise<void> {
	return AuthEmailRuntime.runPromise(
		Effect.gen(function* () {
			const email = yield* Email;
			yield* email.send({
				to,
				subject: SUBJECTS[purpose] ?? SUBJECTS["sign-in"],
				react: OtpEmail({ otp, purpose }),
			});
		}).pipe(
			Effect.catchAll((error) =>
				Effect.sync(() => {
					console.error(`[auth] Failed to send OTP email to ${to}:`, error);
				}),
			),
		),
	);
}
