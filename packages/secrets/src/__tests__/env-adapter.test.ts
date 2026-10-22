import { secretMeta } from "@repo/config";
import type { EnvManifest } from "@repo/config";
import { getEnvManifest } from "@repo/config";
import * as v from "valibot";
import { describe, expect, it } from "vitest";
import { envAdapter } from "../adapters/env";
import { renderAll } from "../commands/generate";

const schema = v.object({
	DATABASE_URL: v.pipe(
		v.string(),
		secretMeta({ scope: "shared", sensitive: true, description: "pg url" }),
	),
	RESEND_API_KEY: v.pipe(
		v.optional(v.string()),
		secretMeta({ scope: ["web", "worker"], sensitive: true }),
	),
});
const manifest: EnvManifest = getEnvManifest(schema);

describe("envAdapter", () => {
	it("is always available (no external CLI)", async () => {
		const avail = await envAdapter.checkAvailable();
		expect(avail.ok).toBe(true);
	});

	it("formats no provider ref — values live in .env / the host dashboard", () => {
		expect(envAdapter.formatRef("DATABASE_URL", "local")).toBe("");
	});

	it("creates no placeholder (nothing to store)", async () => {
		const res = await envAdapter.createPlaceholder("DATABASE_URL", "local");
		expect(res).toEqual({ ref: "", alreadyExisted: false });
	});

	it("get returns null and set is a no-op (no external store)", async () => {
		expect(await envAdapter.get("DATABASE_URL", "local")).toBeNull();
		await expect(envAdapter.set("DATABASE_URL", "x", "local")).resolves.toBeUndefined();
	});
});

describe("renderAll under env adapter", () => {
	it("renders plain KEY= lines with no provider refs", () => {
		const out = renderAll(manifest, envAdapter);
		expect(out.templateBytes).toContain("DATABASE_URL=\n");
		expect(out.templateBytes).not.toContain("op://");
		expect(out.templateBytes).not.toContain("doppler secrets download");
	});

	it("labels the template as the env-first provider", () => {
		const out = renderAll(manifest, envAdapter);
		expect(out.templateBytes).toContain("Provider: env");
	});
});
