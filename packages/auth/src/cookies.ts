/**
 * Edge-safe session-cookie helpers.
 *
 * Better Auth names the session cookie `better-auth.session_token` over http (dev) and
 * prefixes it with `__Secure-` when the base URL is https (production). The edge proxies
 * (`apps/<app>/src/proxy.ts` — Next.js 16's renamed middleware) run before any server
 * code and can only check cookie *presence* by name, so they must check **both** names —
 * otherwise valid production sessions get bounced back to `/login` in a silent loop that
 * http and CI never reproduce.
 *
 * This module has **no** server / Prisma / better-auth imports, so it is safe to import
 * from Next.js edge middleware (`proxy.ts`). Keep it that way — do not add such imports.
 */
export const SESSION_COOKIE_NAMES = [
	"__Secure-better-auth.session_token", // production — https adds the __Secure- prefix
	"better-auth.session_token", // dev — http, no prefix
] as const;

interface RequestCookies {
	get(name: string): { value?: string } | undefined;
}

/** True if a Better Auth session cookie is present (non-empty) under any of its known names. */
export function hasSessionCookie(cookies: RequestCookies): boolean {
	return SESSION_COOKIE_NAMES.some((name) => Boolean(cookies.get(name)?.value));
}
