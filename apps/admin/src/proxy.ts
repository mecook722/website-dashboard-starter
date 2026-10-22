import { hasSessionCookie } from "@repo/auth/cookies";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

/**
 * Edge proxy for the internal admin app.
 *
 * IMPORTANT: This only checks cookie *presence*, not validity or role — a fast redirect
 * for unauthenticated users, NOT an auth gate. Role can't be enforced at the edge (no DB, the
 * cookie is opaque), so authorization lives in app/(admin)/layout.tsx via `requireAdmin()` — that
 * is the authoritative gate. Admin owns its own OTP login (`/login`), so unauthenticated users are
 * sent there — not to the main app — so "log in to admin" stays on admin.
 *
 * `hasSessionCookie` checks both cookie names — Better Auth prefixes the cookie with
 * `__Secure-` under https, so a name-hardcoded check silently bounces valid production
 * sessions.
 */
export function proxy(request: NextRequest) {
	const requestedUrl = request.nextUrl.href;

	// Never redirect the login page itself — it must stay reachable for unauthenticated users, or
	// the check below would send them right back to it (an infinite loop).
	if (request.nextUrl.pathname.startsWith("/login")) {
		return NextResponse.next();
	}

	if (!hasSessionCookie(request.cookies)) {
		// Admin's own login, not the main app's — this is what keeps "log in to admin" on admin.
		const loginUrl = new URL("/login", request.url);
		// Round-trip: after signing in, come back to the admin page the user asked for. The login
		// page validates this against the trusted-origin allowlist (`safeRedirect`), so it can't be
		// abused as an open redirect.
		loginUrl.searchParams.set("callbackURL", requestedUrl);
		return NextResponse.redirect(loginUrl);
	}

	// Cookie present → pass through, but forward the requested URL so the layout guard can build the
	// same callbackURL if the session turns out to be invalid/expired. Overwrites any client-sent
	// value, so the layout never trusts a spoofed header (and web validates it regardless).
	const headers = new Headers(request.headers);
	headers.set("x-admin-url", requestedUrl);
	return NextResponse.next({ request: { headers } });
}

export const config = {
	matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
