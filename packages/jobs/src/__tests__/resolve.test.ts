import { parseEnv } from "@repo/config";
import { describe, expect, it } from "vitest";
import { resolveJobsLayer } from "../index";
import { InlineJobsLive } from "../inline";

const rawCore = {
	DATABASE_URL: "postgresql://user:pass@localhost:5432/test",
	BETTER_AUTH_SECRET: "a-very-long-secret-that-is-at-least-32-characters",
	BETTER_AUTH_URL: "http://localhost:3000",
};

describe("resolveJobsLayer", () => {
	it("falls back to inline execution in Core mode (no integration env)", () => {
		expect(resolveJobsLayer(parseEnv(rawCore))).toBe(InlineJobsLive);
	});

	it("falls back to inline when queue config holds generated placeholders", () => {
		const env = parseEnv({
			...rawCore,
			CLOUDFLARE_QUEUE_URL: "http://localhost:8787/queue",
			CLOUDFLARE_QUEUE_TOKEN: "changeme-cloudflare_queue_token",
		});
		expect(resolveJobsLayer(env)).toBe(InlineJobsLive);
	});

	it("falls back to inline when the token is missing", () => {
		const env = parseEnv({ ...rawCore, CLOUDFLARE_QUEUE_URL: "https://queue.example.com" });
		expect(resolveJobsLayer(env)).toBe(InlineJobsLive);
	});

	it("selects the Cloudflare Queue producer when url and token are real", () => {
		const env = parseEnv({
			...rawCore,
			CLOUDFLARE_QUEUE_URL: "https://queue.example.com",
			CLOUDFLARE_QUEUE_TOKEN: "real_token_123",
		});
		expect(resolveJobsLayer(env)).not.toBe(InlineJobsLive);
	});

	it("selects BullMQ/Redis when REDIS_URL is set", () => {
		const env = parseEnv({ ...rawCore, REDIS_URL: "redis://localhost:6379" });
		expect(resolveJobsLayer(env)).not.toBe(InlineJobsLive);
	});

	it("falls back to inline when REDIS_URL is a generated placeholder", () => {
		const env = parseEnv({ ...rawCore, REDIS_URL: "changeme-redis_url" });
		expect(resolveJobsLayer(env)).toBe(InlineJobsLive);
	});

	it("prefers Redis over Cloudflare when both are configured", () => {
		const env = parseEnv({
			...rawCore,
			REDIS_URL: "redis://localhost:6379",
			CLOUDFLARE_QUEUE_URL: "https://queue.example.com",
			CLOUDFLARE_QUEUE_TOKEN: "real_token_123",
		});
		// Redis takes precedence — a real queue layer, not inline.
		expect(resolveJobsLayer(env)).not.toBe(InlineJobsLive);
	});
});
