import { safeRedirect } from "@repo/auth/redirect";
import { RegisterForm } from "./register-form";

// The `callbackURL` is read per request, so this page must not be statically prerendered.
export const dynamic = "force-dynamic";

// Server Component: validates the post-registration `callbackURL` here (server-side, where the
// trusted-origin allowlist lives) so the client form can redirect to it without any open-redirect
// risk — an untrusted target is sanitized to `/dashboard`.
export default async function RegisterPage({
	searchParams,
}: {
	searchParams: Promise<{ callbackURL?: string }>;
}) {
	const { callbackURL } = await searchParams;
	const redirectTo = safeRedirect(callbackURL, "/dashboard");

	return (
		<div className="flex min-h-screen items-center justify-center p-4">
			<RegisterForm redirectTo={redirectTo} />
		</div>
	);
}
