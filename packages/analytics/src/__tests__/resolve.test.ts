import { parseEnv } from "@repo/config";
import { describe, expect, it } from "vitest";
import { resolveAnalyticsLayer } from "../index";
import { NoopAnalyticsLive } from "../noop";

const rawCore = {
	DATABASE_URL: "postgresql://user:pass@localhost:5432/test",
	BETTER_AUTH_SECRET: "a-very-long-secret-that-is-at-least-32-characters",
	BETTER_AUTH_URL: "http://localhost:3000",
};

describe("resolveAnalyticsLayer", () => {
	it("falls back to noop in Core mode (no integration env)", () => {
		expect(resolveAnalyticsLayer(parseEnv(rawCore))).toBe(NoopAnalyticsLive);
	});

	it("falls back to noop when the key is a generated placeholder", () => {
		const env = parseEnv({ ...rawCore, POSTHOG_KEY: "changeme-posthog_key" });
		expect(resolveAnalyticsLayer(env)).toBe(NoopAnalyticsLive);
	});

	it("selects PostHog when a real key is configured", () => {
		const env = parseEnv({ ...rawCore, POSTHOG_KEY: "phc_real_key" });
		expect(resolveAnalyticsLayer(env)).not.toBe(NoopAnalyticsLive);
	});
});
