import { hasSessionCookie } from "@repo/auth/cookies";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

/**
 * Edge proxy for route protection.
 *
 * IMPORTANT: This only checks cookie *presence*, not validity.
 * It is a fast redirect for unauthenticated users, NOT an auth gate.
 * Every protected server component/route MUST also call getSession()
 * from @/lib/auth-server for actual session validation.
 *
 * `hasSessionCookie` checks both cookie names — Better Auth prefixes the cookie with
 * `__Secure-` under https, so a name-hardcoded check silently bounces valid production
 * sessions back to /login.
 *
 * See: apps/web/src/app/dashboard/layout.tsx for the real auth guard.
 */
export function proxy(request: NextRequest) {
	if (!hasSessionCookie(request.cookies)) {
		return NextResponse.redirect(new URL("/login", request.url));
	}

	return NextResponse.next();
}

export const config = {
	matcher: ["/dashboard/:path*"],
};
