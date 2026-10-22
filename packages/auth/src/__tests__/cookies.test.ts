import { describe, expect, it } from "vitest";
import { SESSION_COOKIE_NAMES, hasSessionCookie } from "../cookies";

// Minimal stand-in for Next's RequestCookies (`.get(name) -> { value } | undefined`).
function cookieJar(entries: Record<string, string>) {
	return {
		get(name: string) {
			return name in entries ? { value: entries[name] } : undefined;
		},
	};
}

describe("hasSessionCookie", () => {
	it("detects the production __Secure- prefixed cookie", () => {
		// Regression: over https Better Auth names the cookie __Secure-better-auth.session_token.
		// The edge proxy previously only checked the unprefixed dev name and bounced valid sessions
		// back to /login (a silent prod login loop that http/CI never reproduced).
		expect(hasSessionCookie(cookieJar({ "__Secure-better-auth.session_token": "abc" }))).toBe(true);
	});

	it("detects the dev (unprefixed) cookie", () => {
		expect(hasSessionCookie(cookieJar({ "better-auth.session_token": "abc" }))).toBe(true);
	});

	it("is false when no session cookie is present", () => {
		expect(hasSessionCookie(cookieJar({ other: "x" }))).toBe(false);
		expect(hasSessionCookie(cookieJar({}))).toBe(false);
	});

	it("treats an empty cookie value as absent", () => {
		expect(hasSessionCookie(cookieJar({ "__Secure-better-auth.session_token": "" }))).toBe(false);
	});

	it("knows both the prefixed and unprefixed names", () => {
		expect(SESSION_COOKIE_NAMES).toContain("better-auth.session_token");
		expect(SESSION_COOKIE_NAMES).toContain("__Secure-better-auth.session_token");
	});
});
