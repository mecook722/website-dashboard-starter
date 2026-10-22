import { OtpLoginForm } from "@repo/auth/otp-login-form";
import { safeRedirect } from "@repo/auth/redirect";

// The `callbackURL` is read per request, so this page must not be statically prerendered.
export const dynamic = "force-dynamic";

// Admin's own OTP login — kept outside the `(admin)` route group so it renders under the bare root
// layout, not the admin guard (gating `/login` would make it unreachable by unauthenticated users).
// Sign-in only: admins are promoted existing users, not signed up here, so no register link.
//
// The default `redirectTo` is admin's own home ("/"), not web's `/dashboard` — each surface honors
// a safe `callbackURL` or falls back to its own default. The admin auth client already targets web
// via `NEXT_PUBLIC_BETTER_AUTH_URL`, so the OTP request/verify calls work cross-origin from here.
export default async function AdminLoginPage({
	searchParams,
}: {
	searchParams: Promise<{ callbackURL?: string }>;
}) {
	const { callbackURL } = await searchParams;
	const redirectTo = safeRedirect(callbackURL, "/");

	return (
		<div className="flex min-h-screen items-center justify-center p-4">
			<OtpLoginForm redirectTo={redirectTo} showRegisterLink={false} />
		</div>
	);
}
