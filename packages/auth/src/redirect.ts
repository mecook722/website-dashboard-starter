/**
 * Redirect-safety helpers. Dependency-free (only `process.env`) so they're safe to import from
 * edge/proxy, server components, and tests alike.
 *
 * The threat: a login flow that honors a `callbackURL` from the query string is an open-redirect
 * (and phishing) vector unless the target is validated. `safeRedirect` only ever returns a
 * same-origin path or an absolute URL whose origin is explicitly trusted — anything else falls
 * back. This is the single place that decides "is this redirect target allowed".
 */

/**
 * The origins allowed to share the session / receive post-login redirects: web + admin. Mirrors
 * Better Auth's `trustedOrigins` (see `server.ts`). Set `AUTH_TRUSTED_ORIGINS` (comma-separated
 * absolute URLs) in production; defaults to the local web + admin ports in dev.
 */
export function resolveTrustedOrigins(): string[] {
	const fromEnv = (process.env.AUTH_TRUSTED_ORIGINS ?? "")
		.split(",")
		.map((s) => s.trim())
		.filter(Boolean);
	if (fromEnv.length > 0) return fromEnv;

	// Fail loud in production instead of silently trusting localhost — an unset value there either
	// breaks real auth (Better Auth rejects the true origin) or weakens origin/redirect checks.
	// Skip during the build phase: the build doesn't serve requests, and the deploy sets the var
	// before the server actually starts.
	const isBuildPhase = process.env.NEXT_PHASE === "phase-production-build";
	if (process.env.NODE_ENV === "production" && !isBuildPhase) {
		throw new Error(
			"AUTH_TRUSTED_ORIGINS is required in production. Set it to a comma-separated list of " +
				"absolute origins (e.g. https://example.com,https://admin.example.com). " +
				"Refusing to fall back to localhost.",
		);
	}
	return ["http://localhost:3000", "http://localhost:3001"];
}

/**
 * Sanitize a post-login redirect target. Returns:
 * - a same-origin **path** (e.g. `/dashboard`) when `raw` is a safe relative path,
 * - the **absolute URL** when `raw`'s origin is in the trusted list (cross-app, e.g. admin),
 * - `fallback` for anything else (missing, off-origin, protocol-relative, malformed).
 *
 * Never returns an untrusted origin, so it can't be used to bounce a user to an attacker's site.
 */
export function safeRedirect(raw: string | null | undefined, fallback = "/dashboard"): string {
	if (!raw || typeof raw !== "string") return fallback;

	try {
		// Absolute URL → only allowed if its origin is trusted.
		if (/^https?:\/\//i.test(raw)) {
			const url = new URL(raw);
			return resolveTrustedOrigins().includes(url.origin) ? url.href : fallback;
		}

		// Otherwise treat as a relative path. Reject protocol-relative (`//host`) and backslash
		// tricks (`/\host`, which browsers normalize to `//host`) up front...
		if (!raw.startsWith("/") || raw.startsWith("//") || raw.startsWith("/\\")) return fallback;

		// ...then normalize against the app origin and confirm it didn't escape to another origin.
		const base = resolveTrustedOrigins()[0] ?? "http://localhost:3000";
		const resolved = new URL(raw, base);
		if (resolved.origin !== new URL(base).origin) return fallback;
		return `${resolved.pathname}${resolved.search}${resolved.hash}`;
	} catch {
		return fallback;
	}
}
