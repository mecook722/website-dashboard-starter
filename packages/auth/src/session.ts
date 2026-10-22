import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { isAdmin } from "./roles";
import { auth } from "./server";

/** Server-side: the current session, or null when unauthenticated. */
export async function getSession() {
	return auth.api.getSession({ headers: await headers() });
}

/**
 * Server-side guard: returns the session, or redirects unauthenticated users.
 * `redirectTo` accepts a path ("/login") or an absolute URL — cross-origin apps
 * like admin send users to the main app's login.
 */
export async function requireSession(redirectTo = "/login") {
	const session = await getSession();
	if (!session) {
		redirect(redirectTo);
	}
	return session;
}

/**
 * Server-side guard for admin-only routes. Redirects unauthenticated users to `loginRedirect`
 * and authenticated-but-non-admin users to `forbiddenRedirect` (they're logged in, just not
 * authorized — sending them to a login page would be a confusing loop).
 *
 * Use this in **layouts and page Server Components** (it redirects). For **route handlers and
 * server actions** — which do NOT run parent layouts — use {@link getAdminSession} instead and
 * return a 403 / typed error. A layout guard alone never protects a route handler or action.
 */
export async function requireAdmin({
	loginRedirect = "/login",
	forbiddenRedirect = "/dashboard",
}: { loginRedirect?: string; forbiddenRedirect?: string } = {}) {
	const session = await getSession();
	if (!session) {
		redirect(loginRedirect);
	}
	if (!isAdmin(session)) {
		redirect(forbiddenRedirect);
	}
	return session;
}

/**
 * Non-redirecting admin check for **route handlers and server actions**. Returns the session when
 * the caller is an admin, otherwise `null` — the caller decides the response (a 403 for an API
 * route, a typed error result for an action). Route handlers and server actions never execute the
 * admin layout, so its `requireAdmin` guard does not cover them; call this at the top of each.
 */
export async function getAdminSession() {
	const session = await getSession();
	return session && isAdmin(session) ? session : null;
}
