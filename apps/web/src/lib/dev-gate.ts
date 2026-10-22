/**
 * Whether the local dev tooling (dev status page, dev email inbox, latest-otp API) is available.
 *
 * On by default in development; opt in elsewhere with `DEV_STATUS_ENABLED=true`, opt out in dev
 * with `DEV_STATUS_ENABLED=false`. Mirrors the gate in `app/dev/page.tsx`. Callers MUST enforce
 * this before exposing captured emails or OTP codes — these surfaces must never be reachable in
 * production.
 */
export function isDevToolsEnabled(): boolean {
	return (
		process.env.DEV_STATUS_ENABLED === "true" ||
		(process.env.NODE_ENV === "development" && process.env.DEV_STATUS_ENABLED !== "false")
	);
}

/**
 * Stricter gate for surfaces that expose **secrets** — the dev email inbox and the OTP reader.
 * These must NEVER be reachable in production, even if someone sets `DEV_STATUS_ENABLED=true` there
 * (which is legitimate for the harmless status page). Hard-gated on `NODE_ENV` in addition.
 */
export function isDevInboxEnabled(): boolean {
	return process.env.NODE_ENV !== "production" && isDevToolsEnabled();
}

/** Extract the first 6-digit OTP from a captured email body (dev/e2e only). */
export function extractOtp(html: string): string | null {
	return html.match(/\b(\d{6})\b/)?.[1] ?? null;
}
