import { describe, expect, it } from "vitest";
import {
	firstActiveValue,
	isActiveValue,
	isIntegrationEnabled,
	isPlaceholderValue,
	parseEnv,
} from "../env";

describe("parseEnv", () => {
	const validCore = {
		DATABASE_URL: "postgresql://user:pass@localhost:5432/test",
		BETTER_AUTH_SECRET: "a-very-long-secret-that-is-at-least-32-characters",
		BETTER_AUTH_URL: "http://localhost:3000",
	};

	it("parses valid core env vars", () => {
		const result = parseEnv(validCore);
		expect(result.DATABASE_URL).toBe(validCore.DATABASE_URL);
		expect(result.NODE_ENV).toBe("development");
	});

	it("parses with no database or login vars (a simple website)", () => {
		const result = parseEnv({});
		expect(result.DATABASE_URL).toBeUndefined();
		expect(result.BETTER_AUTH_SECRET).toBeUndefined();
		expect(result.BETTER_AUTH_URL).toBeUndefined();
	});

	it("throws on a malformed DATABASE_URL", () => {
		expect(() => parseEnv({ ...validCore, DATABASE_URL: "not-a-url" })).toThrow(
			"Invalid environment variables",
		);
	});

	it("throws on short BETTER_AUTH_SECRET", () => {
		expect(() => parseEnv({ ...validCore, BETTER_AUTH_SECRET: "short" })).toThrow(
			"Invalid environment variables",
		);
	});

	it("allows optional integration vars to be missing", () => {
		const result = parseEnv(validCore);
		expect(result.POSTHOG_KEY).toBeUndefined();
		expect(result.RESEND_API_KEY).toBeUndefined();
	});

	it("accepts integration vars when provided", () => {
		const result = parseEnv({ ...validCore, POSTHOG_KEY: "phc_test123" });
		expect(result.POSTHOG_KEY).toBe("phc_test123");
	});
});

describe("isIntegrationEnabled", () => {
	const env = parseEnv({
		DATABASE_URL: "postgresql://user:pass@localhost:5432/test",
		BETTER_AUTH_SECRET: "a-very-long-secret-that-is-at-least-32-characters",
		BETTER_AUTH_URL: "http://localhost:3000",
		POSTHOG_KEY: "phc_test",
	});

	it("returns true when key is set", () => {
		expect(isIntegrationEnabled("POSTHOG_KEY", env)).toBe(true);
	});

	it("returns false when key is not set", () => {
		expect(isIntegrationEnabled("RESEND_API_KEY", env)).toBe(false);
	});

	it("returns false when key holds a generated placeholder", () => {
		const placeholderEnv = parseEnv({
			DATABASE_URL: "postgresql://user:pass@localhost:5432/test",
			BETTER_AUTH_SECRET: "a-very-long-secret-that-is-at-least-32-characters",
			BETTER_AUTH_URL: "http://localhost:3000",
			RESEND_API_KEY: "changeme-resend_api_key",
		});
		expect(isIntegrationEnabled("RESEND_API_KEY", placeholderEnv)).toBe(false);
	});
});

describe("isPlaceholderValue", () => {
	it("detects changeme- placeholders", () => {
		expect(isPlaceholderValue("changeme-resend_api_key")).toBe(true);
	});

	it("treats real values, empty, and undefined as non-placeholders", () => {
		expect(isPlaceholderValue("re_realkey")).toBe(false);
		expect(isPlaceholderValue("")).toBe(false);
		expect(isPlaceholderValue(undefined)).toBe(false);
	});
});

describe("isActiveValue", () => {
	it("is true only for real, non-empty, non-placeholder values", () => {
		expect(isActiveValue("re_realkey")).toBe(true);
	});

	it("is false for undefined, empty, and placeholder values", () => {
		expect(isActiveValue(undefined)).toBe(false);
		expect(isActiveValue("")).toBe(false);
		expect(isActiveValue("changeme-posthog_key")).toBe(false);
	});
});

describe("firstActiveValue", () => {
	it("returns the first active candidate", () => {
		expect(firstActiveValue(undefined, "", "changeme-x", "real")).toBe("real");
	});

	it("returns undefined when no candidate is active", () => {
		expect(firstActiveValue(undefined, "", "changeme-x")).toBeUndefined();
	});
});
