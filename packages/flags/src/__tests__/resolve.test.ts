import { parseEnv } from "@repo/config";
import { describe, expect, it } from "vitest";
import { resolveFeatureFlagsLayer } from "../index";
import { PosthogFeatureFlagsLive } from "../posthog";

const rawCore = {
	DATABASE_URL: "postgresql://user:pass@localhost:5432/test",
	BETTER_AUTH_SECRET: "a-very-long-secret-that-is-at-least-32-characters",
	BETTER_AUTH_URL: "http://localhost:3000",
};

// StaticFeatureFlagsLive() builds a fresh layer per call, so the fallback isn't a stable
// reference to compare against — we assert PostHog is NOT selected instead.
describe("resolveFeatureFlagsLayer", () => {
	it("does not select PostHog in Core mode (no integration env)", () => {
		expect(resolveFeatureFlagsLayer(parseEnv(rawCore))).not.toBe(PosthogFeatureFlagsLive);
	});

	it("does not select PostHog when the key is a generated placeholder", () => {
		const env = parseEnv({ ...rawCore, POSTHOG_KEY: "changeme-posthog_key" });
		expect(resolveFeatureFlagsLayer(env)).not.toBe(PosthogFeatureFlagsLive);
	});

	it("selects PostHog when a real key is configured", () => {
		const env = parseEnv({ ...rawCore, POSTHOG_KEY: "phc_real_key" });
		expect(resolveFeatureFlagsLayer(env)).toBe(PosthogFeatureFlagsLive);
	});
});
