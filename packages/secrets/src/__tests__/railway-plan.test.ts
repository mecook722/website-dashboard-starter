import { type EnvManifest, getEnvManifest, secretMeta } from "@repo/config";
import * as v from "valibot";
import { describe, expect, it } from "vitest";
import { formatRailwayPlan } from "../commands/railway-plan";
import { planTopology } from "../topology";

const manifest: EnvManifest = getEnvManifest(
	v.object({
		DATABASE_URL: v.pipe(v.string(), secretMeta({ scope: "shared", sensitive: true })),
		PAYLOAD_SECRET: v.pipe(v.optional(v.string()), secretMeta({ scope: ["cms"], sensitive: true })),
	}),
);
const plan = planTopology(manifest, "myapp", ["dev", "stg", "prd"]);
const out = formatRailwayPlan(plan);

describe("formatRailwayPlan", () => {
	it("maps the Common project to all services", () => {
		expect(out).toMatch(/myapp-common\s+→\s+all services \(project-shared variables\)/);
	});

	it("maps each service project to its Railway service", () => {
		expect(out).toMatch(/myapp-cms\s+→\s+cms service/);
	});

	it("includes the deployment tiers in the guidance", () => {
		expect(out).toContain("dev/stg/prd");
	});

	it("only lists projects present in the plan", () => {
		// No web/admin/worker vars in this manifest → no rows for them.
		expect(out).not.toContain("myapp-web");
		expect(out).not.toContain("myapp-worker");
	});
});
