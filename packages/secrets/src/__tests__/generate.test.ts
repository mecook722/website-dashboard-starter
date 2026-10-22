import { secretMeta } from "@repo/config";
import type { EnvManifest } from "@repo/config";
import { getEnvManifest } from "@repo/config";
import * as v from "valibot";
import { describe, expect, it } from "vitest";
import { dopplerAdapter } from "../adapters/doppler";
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
	NEXT_PUBLIC_FOO: v.pipe(v.optional(v.string()), secretMeta({ scope: ["web"], sensitive: false })),
});
const manifest: EnvManifest = getEnvManifest(schema);

describe("renderAll", () => {
	it("is idempotent under the doppler adapter", () => {
		const a = renderAll(manifest, dopplerAdapter);
		const b = renderAll(manifest, dopplerAdapter);
		expect(a).toEqual(b);
	});

	it("emits flat refs for doppler", () => {
		const out = renderAll(manifest, dopplerAdapter);
		expect(out.templateBytes).toContain("DATABASE_URL=DATABASE_URL");
	});

	it("emits plain KEY= lines (no provider refs) for env", () => {
		const out = renderAll(manifest, envAdapter);
		expect(out.templateBytes).toContain("DATABASE_URL=\n");
		expect(out.templateBytes).not.toContain("op://");
	});

	it("includes every var in .env.example", () => {
		const out = renderAll(manifest, dopplerAdapter);
		for (const name of Object.keys(manifest)) {
			expect(out.exampleBytes).toContain(`${name}=`);
		}
	});

	it("includes every var in dev manifest data", () => {
		const out = renderAll(manifest, dopplerAdapter);
		for (const name of Object.keys(manifest)) {
			expect(out.devManifestBytes).toContain(`"${name}"`);
		}
	});

	it("only placeholders required sensitive vars; optional vars render blank in .env.example", () => {
		const out = renderAll(manifest, dopplerAdapter);
		// Required + sensitive → keep a `changeme-` placeholder the user must replace.
		expect(out.exampleBytes).toContain("DATABASE_URL=changeme-database_url");
		// Optional sensitive → blank, so copying .env.example never activates the integration.
		expect(out.exampleBytes).toContain("RESEND_API_KEY=\n");
		expect(out.exampleBytes).not.toContain("changeme-resend_api_key");
		// Optional non-sensitive → blank.
		expect(out.exampleBytes).toContain("NEXT_PUBLIC_FOO=\n");
	});
});
