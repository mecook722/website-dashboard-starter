import {
	type AppName,
	type EnvManifest,
	getEnvManifest,
	manifestForApp,
	secretMeta,
} from "@repo/config";
import * as v from "valibot";
import { describe, expect, it } from "vitest";
import { appPullGroups, planTopology, projectName } from "../topology";

const schema = v.object({
	// shared → Common
	DATABASE_URL: v.pipe(v.string(), secretMeta({ scope: "shared", sensitive: true })),
	// single service → that service's project only
	PAYLOAD_SECRET: v.pipe(v.optional(v.string()), secretMeta({ scope: ["cms"], sensitive: true })),
	REDIS_URL: v.pipe(v.optional(v.string()), secretMeta({ scope: ["worker"], sensitive: true })),
	// subset (not all, not one) → each listed service's project (duplicated)
	NEXT_PUBLIC_SITE_URL: v.pipe(
		v.optional(v.string()),
		secretMeta({ scope: ["web", "admin"], sensitive: false }),
	),
});
const manifest: EnvManifest = getEnvManifest(schema);

const byRole = (m: EnvManifest, base = "myapp", tiers = ["dev", "stg", "prd"]) => {
	const plan = planTopology(m, base, tiers);
	return new Map(plan.projects.map((p) => [p.role, p]));
};

describe("projectName", () => {
	it("names the common and per-service projects predictably", () => {
		expect(projectName("myapp", "common")).toBe("myapp-common");
		expect(projectName("myapp", "web")).toBe("myapp-web");
	});
});

describe("planTopology", () => {
	it("routes shared vars to the Common project, and only those", () => {
		const common = byRole(manifest).get("common");
		expect(common?.project).toBe("myapp-common");
		expect(common?.vars).toEqual(["DATABASE_URL"]);
	});

	it("routes a single-service var to that service's project only", () => {
		const roles = byRole(manifest);
		expect(roles.get("cms")?.vars).toEqual(["PAYLOAD_SECRET"]);
		expect(roles.get("worker")?.vars).toEqual(["REDIS_URL"]);
	});

	it("duplicates a subset-scoped var into each listed service's project (not Common)", () => {
		const roles = byRole(manifest);
		expect(roles.get("web")?.vars).toEqual(["NEXT_PUBLIC_SITE_URL"]);
		expect(roles.get("admin")?.vars).toEqual(["NEXT_PUBLIC_SITE_URL"]);
		expect(roles.get("common")?.vars).not.toContain("NEXT_PUBLIC_SITE_URL");
	});

	it("omits projects for services with no service-specific vars", () => {
		// Only DATABASE_URL is shared; with no service vars, only Common is planned.
		const sharedOnly = getEnvManifest(
			v.object({
				DATABASE_URL: v.pipe(v.string(), secretMeta({ scope: "shared", sensitive: true })),
			}),
		);
		const plan = planTopology(sharedOnly, "myapp", ["dev"]);
		expect(plan.projects.map((p) => p.role)).toEqual(["common"]);
	});

	it("Common is always first; service projects follow", () => {
		const plan = planTopology(manifest, "myapp", ["dev"]);
		expect(plan.projects[0]?.role).toBe("common");
		expect(plan.projects.map((p) => p.role)).toEqual(["common", "web", "admin", "cms", "worker"]);
	});

	it("sorts var names within a project deterministically", () => {
		const m = getEnvManifest(
			v.object({
				Z_VAR: v.pipe(v.string(), secretMeta({ scope: "shared", sensitive: false })),
				A_VAR: v.pipe(v.string(), secretMeta({ scope: "shared", sensitive: false })),
			}),
		);
		expect(planTopology(m, "myapp", ["dev"]).projects[0]?.vars).toEqual(["A_VAR", "Z_VAR"]);
	});

	it("carries the tiers through unchanged", () => {
		expect(planTopology(manifest, "myapp", ["dev", "stg", "prd"]).tiers).toEqual([
			"dev",
			"stg",
			"prd",
		]);
	});
});

describe("appPullGroups", () => {
	const groupsByRole = (app: AppName) =>
		new Map(appPullGroups(manifest, "myapp", app).map((g) => [g.role, g]));

	it("pulls an app's shared vars from Common and its own vars from its service project", () => {
		const web = groupsByRole("web");
		expect(web.get("common")).toMatchObject({ project: "myapp-common", vars: ["DATABASE_URL"] });
		expect(web.get("web")).toMatchObject({ project: "myapp-web", vars: ["NEXT_PUBLIC_SITE_URL"] });
	});

	it("gives web and admin the same var name from their own (different) projects", () => {
		expect(groupsByRole("web").get("web")?.project).toBe("myapp-web");
		expect(groupsByRole("admin").get("admin")?.project).toBe("myapp-admin");
		// Same var name, sourced per-service → can hold a different value per service.
		expect(groupsByRole("web").get("web")?.vars).toEqual(["NEXT_PUBLIC_SITE_URL"]);
		expect(groupsByRole("admin").get("admin")?.vars).toEqual(["NEXT_PUBLIC_SITE_URL"]);
	});

	it("the union of group vars equals manifestForApp", () => {
		for (const app of ["web", "admin", "cms", "worker"] as const) {
			const grouped = appPullGroups(manifest, "myapp", app)
				.flatMap((g) => g.vars)
				.sort();
			const expected = manifestForApp(manifest, app)
				.map((m) => m.name)
				.sort();
			expect(grouped).toEqual(expected);
		}
	});

	it("yields only the Common group for an app with no own vars", () => {
		const sharedOnly = getEnvManifest(
			v.object({
				DATABASE_URL: v.pipe(v.string(), secretMeta({ scope: "shared", sensitive: true })),
			}),
		);
		const groups = appPullGroups(sharedOnly, "myapp", "worker");
		expect(groups.map((g) => g.role)).toEqual(["common"]);
	});
});
