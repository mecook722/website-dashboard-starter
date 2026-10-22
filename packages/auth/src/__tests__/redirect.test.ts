import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { resolveTrustedOrigins, safeRedirect } from "../redirect";

// Pin the trusted origins so the tests don't depend on ambient env.
const ORIGINAL = process.env.AUTH_TRUSTED_ORIGINS;
beforeEach(() => {
	process.env.AUTH_TRUSTED_ORIGINS = "https://app.example.com,https://admin.example.com";
});
afterEach(() => {
	if (ORIGINAL === undefined) Reflect.deleteProperty(process.env, "AUTH_TRUSTED_ORIGINS");
	else process.env.AUTH_TRUSTED_ORIGINS = ORIGINAL;
});

describe("resolveTrustedOrigins", () => {
	it("returns the configured origins", () => {
		process.env.AUTH_TRUSTED_ORIGINS = "https://a.test,https://b.test";
		expect(resolveTrustedOrigins()).toEqual(["https://a.test", "https://b.test"]);
	});

	it("falls back to localhost outside production when unset", () => {
		Reflect.deleteProperty(process.env, "AUTH_TRUSTED_ORIGINS");
		expect(resolveTrustedOrigins()).toContain("http://localhost:3000");
	});

	it("throws in production when unset (fail loud, not localhost)", () => {
		Reflect.deleteProperty(process.env, "AUTH_TRUSTED_ORIGINS");
		const originalNodeEnv = process.env.NODE_ENV;
		process.env.NODE_ENV = "production";
		try {
			expect(() => resolveTrustedOrigins()).toThrow(
				/AUTH_TRUSTED_ORIGINS is required in production/,
			);
		} finally {
			process.env.NODE_ENV = originalNodeEnv;
		}
	});
});

describe("safeRedirect", () => {
	it("returns the fallback for missing/empty input", () => {
		expect(safeRedirect(undefined)).toBe("/dashboard");
		expect(safeRedirect(null)).toBe("/dashboard");
		expect(safeRedirect("")).toBe("/dashboard");
		expect(safeRedirect("  ", "/home")).toBe("/home");
	});

	it("allows same-origin relative paths", () => {
		expect(safeRedirect("/admin/users")).toBe("/admin/users");
		expect(safeRedirect("/dashboard?tab=1")).toBe("/dashboard?tab=1");
	});

	it("allows absolute URLs on a trusted origin (cross-app round-trip)", () => {
		expect(safeRedirect("https://admin.example.com/users")).toBe("https://admin.example.com/users");
	});

	it("rejects absolute URLs on an untrusted origin (open-redirect)", () => {
		expect(safeRedirect("https://evil.example/phish")).toBe("/dashboard");
		expect(safeRedirect("https://admin.example.com.evil.test/x")).toBe("/dashboard");
	});

	it("rejects protocol-relative and backslash tricks", () => {
		expect(safeRedirect("//evil.test")).toBe("/dashboard");
		expect(safeRedirect("/\\evil.test")).toBe("/dashboard");
		expect(safeRedirect("https:evil.test")).toBe("/dashboard");
	});

	it("rejects non-http(s) schemes", () => {
		expect(safeRedirect("javascript:alert(1)")).toBe("/dashboard");
		expect(safeRedirect("data:text/html,x")).toBe("/dashboard");
	});
});
