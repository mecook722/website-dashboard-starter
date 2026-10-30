import * as v from "valibot";
import { describe, expect, it } from "vitest";
import { envSchema } from "../env";
import { getEnvManifest, manifestForApp, secretMeta, sharedVars } from "../meta";

describe("getEnvManifest", () => {
	const manifest = getEnvManifest(envSchema);

	it("extracts every annotated var", () => {
		expect(manifest.DATABASE_URL).toBeDefined();
		expect(manifest.BETTER_AUTH_SECRET).toBeDefined();
		expect(manifest.RESEND_API_KEY).toBeDefined();
		expect(manifest.NEXT_PUBLIC_POSTHOG_KEY).toBeDefined();
	});

	it("skips unannotated vars", () => {
		expect(manifest.NODE_ENV).toBeUndefined();
	});

	it("marks scope correctly", () => {
		expect(manifest.DATABASE_URL.scope).toBe("shared");
		expect(manifest.RESEND_API_KEY.scope).toEqual(["web", "worker"]);
	});

	it("marks sensitive correctly", () => {
		expect(manifest.DATABASE_URL.sensitive).toBe(true);
		expect(manifest.BETTER_AUTH_URL.sensitive).toBe(false);
	});

	it("marks optional vars as not required", () => {
		// The database and login vars are optional so a simple website runs without them.
		expect(manifest.DATABASE_URL.required).toBe(false);
		expect(manifest.RESEND_API_KEY.required).toBe(false);
	});

	it("detects NEXT_PUBLIC_ prefix", () => {
		expect(manifest.NEXT_PUBLIC_POSTHOG_KEY.publicExposed).toBe(true);
		expect(manifest.DATABASE_URL.publicExposed).toBe(false);
	});
});

describe("manifestForApp / sharedVars", () => {
	const manifest = getEnvManifest(envSchema);

	it("filters to shared + in-scope vars", () => {
		const webVars = manifestForApp(manifest, "web").map((m) => m.name);
		expect(webVars).toContain("DATABASE_URL");
		expect(webVars).toContain("RESEND_API_KEY");
		expect(webVars).not.toContain("CLOUDFLARE_QUEUE_URL");
	});

	it("returns only shared vars", () => {
		const names = sharedVars(manifest).map((m) => m.name);
		expect(names).toContain("DATABASE_URL");
		expect(names).not.toContain("RESEND_API_KEY");
	});
});

describe("secretMeta on ad-hoc schemas", () => {
	it("attaches and extracts metadata", () => {
		const schema = v.object({
			FOO: v.pipe(
				v.string(),
				secretMeta({ scope: "shared", sensitive: true, description: "test" }),
			),
			BAR: v.pipe(v.optional(v.string()), secretMeta({ scope: ["web"], sensitive: false })),
		});
		const m = getEnvManifest(schema);
		expect(m.FOO.scope).toBe("shared");
		expect(m.FOO.description).toBe("test");
		expect(m.FOO.required).toBe(true);
		expect(m.BAR.required).toBe(false);
		expect(m.BAR.scope).toEqual(["web"]);
	});
});
