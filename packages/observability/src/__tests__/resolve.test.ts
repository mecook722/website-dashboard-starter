import { parseEnv } from "@repo/config";
import { describe, expect, it } from "vitest";
import { ConsoleObservabilityLive } from "../console";
import { resolveObservabilityLayer } from "../index";

const rawCore = {
	DATABASE_URL: "postgresql://user:pass@localhost:5432/test",
	BETTER_AUTH_SECRET: "a-very-long-secret-that-is-at-least-32-characters",
	BETTER_AUTH_URL: "http://localhost:3000",
};

describe("resolveObservabilityLayer", () => {
	it("falls back to console in Core mode (no integration env)", () => {
		expect(resolveObservabilityLayer(parseEnv(rawCore))).toBe(ConsoleObservabilityLive);
	});

	it("falls back to console when the key is a generated placeholder", () => {
		const env = parseEnv({ ...rawCore, POSTHOG_KEY: "changeme-posthog_key" });
		expect(resolveObservabilityLayer(env)).toBe(ConsoleObservabilityLive);
	});

	it("selects PostHog when a real key is configured", () => {
		const env = parseEnv({ ...rawCore, POSTHOG_KEY: "phc_real_key" });
		expect(resolveObservabilityLayer(env)).not.toBe(ConsoleObservabilityLive);
	});
});
