import { parseEnv } from "@repo/config";
import { describe, expect, it } from "vitest";
import { ConsoleEmailLive } from "../console";
import { DevInboxEmailLive } from "../dev-inbox";
import { resolveEmailLayer } from "../index";

const rawCore = {
	DATABASE_URL: "postgresql://user:pass@localhost:5432/test",
	BETTER_AUTH_SECRET: "a-very-long-secret-that-is-at-least-32-characters",
	BETTER_AUTH_URL: "http://localhost:3000",
};

// parseEnv defaults NODE_ENV to "development", so rawCore resolves as a dev environment.

describe("resolveEmailLayer", () => {
	it("captures to the dev inbox in Core dev mode (no integration env)", () => {
		expect(resolveEmailLayer(parseEnv(rawCore))).toBe(DevInboxEmailLive);
	});

	it("captures to the dev inbox when the API key is a generated placeholder", () => {
		const env = parseEnv({ ...rawCore, RESEND_API_KEY: "changeme-resend_api_key" });
		expect(resolveEmailLayer(env)).toBe(DevInboxEmailLive);
	});

	it("falls back to console (not the dev inbox) in production with no transport", () => {
		const env = parseEnv({ ...rawCore, NODE_ENV: "production" });
		const layer = resolveEmailLayer(env);
		expect(layer).toBe(ConsoleEmailLive);
		expect(layer).not.toBe(DevInboxEmailLive);
	});

	it("selects Resend when a real API key is configured", () => {
		const env = parseEnv({ ...rawCore, RESEND_API_KEY: "re_real_key_123" });
		const layer = resolveEmailLayer(env);
		expect(layer).not.toBe(ConsoleEmailLive);
		expect(layer).not.toBe(DevInboxEmailLive);
	});

	it("selects SMTP when SMTP_URL is configured", () => {
		const env = parseEnv({ ...rawCore, SMTP_URL: "smtp://localhost:1025" });
		const layer = resolveEmailLayer(env);
		expect(layer).not.toBe(ConsoleEmailLive);
		expect(layer).not.toBe(DevInboxEmailLive);
	});

	it("captures to the dev inbox when SMTP_URL is a generated placeholder", () => {
		const env = parseEnv({ ...rawCore, SMTP_URL: "changeme-smtp_url" });
		expect(resolveEmailLayer(env)).toBe(DevInboxEmailLive);
	});
});
