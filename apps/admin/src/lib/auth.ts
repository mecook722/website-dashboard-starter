import { getAdminSession, requireAdmin } from "@repo/auth/session";

/**
 * Admin-local auth guards.
 *
 *   - `requireAdminPage(callbackURL?)` — for layouts and page Server Components. Redirects.
 *   - `getAdminSession()` — for route handlers and server actions. Returns the session or `null`;
 *     the caller returns a 403 / typed error. Route handlers and actions do NOT run the admin
 *     layout, so they are unprotected unless they call this themselves.
 *
 * No role-based routing here: admin owns its own `/login` (unauthenticated → stays on admin), and
 * a signed-in non-admin is sent to the **main app's** `/dashboard` — they're logged in, just not
 * authorized for admin, so they belong in the app, not the marketing home.
 */
const webBase = (process.env.BETTER_AUTH_URL ?? "http://localhost:3000").replace(/\/$/, "");

export function requireAdminPage(callbackURL?: string) {
	// Relative path — admin's own login, not the main app's. `next/navigation`'s `redirect` (which
	// `requireAdmin` calls) accepts a path directly, no origin needed.
	const loginRedirect = callbackURL
		? `/login?callbackURL=${encodeURIComponent(callbackURL)}`
		: "/login";
	return requireAdmin({ loginRedirect, forbiddenRedirect: `${webBase}/dashboard` });
}

export { getAdminSession };
