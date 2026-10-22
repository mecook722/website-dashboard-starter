import { describe, expect, it } from "vitest";
import { __insertIntoSchemaForTest, chooseTargetSchema } from "../commands/declare.internal";

const stubSource = `import * as v from "valibot";
import { secretMeta } from "./meta";

const coreSchema = v.object({
	DATABASE_URL: v.pipe(v.string(), secretMeta({ scope: "shared", sensitive: true })),
});

const integratedSchema = v.object({
	POSTHOG_KEY: v.pipe(v.optional(v.string()), secretMeta({ scope: ["web"], sensitive: true })),
});

export const envSchema = v.intersect([coreSchema, integratedSchema]);
`;

describe("declare AST codemod", () => {
	it("inserts a per-app var into integratedSchema", () => {
		const { next, inserted } = __insertIntoSchemaForTest(stubSource, {
			name: "STRIPE_KEY",
			scope: ["web"],
			sensitive: true,
			required: false,
		});
		expect(inserted).toBe(true);
		expect(next).toContain("STRIPE_KEY: v.pipe(");
		expect(next).toContain(`secretMeta({ scope: ["web"], sensitive: true })`);
		// must still contain existing entries
		expect(next).toContain("DATABASE_URL");
		expect(next).toContain("POSTHOG_KEY");
	});

	it("inserts a required shared var into coreSchema", () => {
		const { next, inserted } = __insertIntoSchemaForTest(stubSource, {
			name: "NEW_CORE",
			scope: "shared",
			sensitive: false,
			required: true,
		});
		expect(inserted).toBe(true);
		// Expect NEW_CORE to land inside coreSchema (before envSchema export)
		const coreIdx = next.indexOf("coreSchema = v.object");
		const integratedIdx = next.indexOf("integratedSchema");
		const newIdx = next.indexOf("NEW_CORE:");
		expect(newIdx).toBeGreaterThan(coreIdx);
		expect(newIdx).toBeLessThan(integratedIdx);
		expect(next).toContain("NEW_CORE: v.pipe(");
		expect(next).toContain("v.string()");
	});

	it("throws when --required is combined with non-shared scope", () => {
		expect(() =>
			chooseTargetSchema({ name: "STRIPE_KEY", scope: ["web"], sensitive: true, required: true }),
		).toThrow(/--required can only be used with --scope shared/);
	});
});
