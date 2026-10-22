import { getEnvManifest, secretMeta } from "@repo/config";
import * as v from "valibot";
import { describe, expect, it } from "vitest";
import type { ProjectSnapshot } from "../client";
import { buildPlan } from "../plan";

const schema = v.object({
	DATABASE_URL: v.pipe(v.string(), secretMeta({ scope: "shared", sensitive: true })),
	RESEND_API_KEY: v.pipe(v.optional(v.string()), secretMeta({ scope: ["web"], sensitive: true })),
});

const manifest = getEnvManifest(schema);

const snapshot: ProjectSnapshot = {
	id: "proj-1",
	name: "starter",
	environments: [{ id: "env-prod", name: "production" }],
	services: [
		{ id: "svc-web", name: "web" },
		{ id: "svc-worker", name: "worker" },
	],
	sharedVariables: [{ name: "LEGACY_VAR", value: "hand-set", environmentId: "env-prod" }],
	serviceVariables: [],
};

describe("buildPlan", () => {
	it("adds manifest shared vars", () => {
		const plan = buildPlan({
			snapshot,
			manifest,
			appForService: (s) => (s.name === "web" ? "web" : null),
			valueFor: (name) =>
				name === "DATABASE_URL" ? "postgres://…" : name === "RESEND_API_KEY" ? "re_123" : undefined,
		});
		const adds = plan.changes.filter((c) => c.kind === "add");
		expect(adds.some((c) => c.level === "shared" && c.name === "DATABASE_URL")).toBe(true);
		expect(adds.some((c) => c.level === "shared" && c.name === "RESEND_API_KEY")).toBe(true);
	});

	it("classifies unmanaged vars", () => {
		const plan = buildPlan({
			snapshot,
			manifest,
			appForService: () => null,
			valueFor: () => undefined,
		});
		const unmanaged = plan.changes.filter((c) => c.kind === "unmanaged");
		expect(unmanaged).toHaveLength(1);
		expect(unmanaged[0]?.name).toBe("LEGACY_VAR");
	});

	it("links web service to shared vars but not worker (not in scope)", () => {
		const plan = buildPlan({
			snapshot,
			manifest,
			appForService: (s) => (s.name === "web" ? "web" : s.name === "worker" ? "worker" : null),
			valueFor: () => "x",
		});
		const svcAdds = plan.changes.filter((c) => c.kind === "add" && c.level === "service");
		const forWeb = svcAdds.filter((c) => c.serviceName === "web").map((c) => c.name);
		const forWorker = svcAdds.filter((c) => c.serviceName === "worker").map((c) => c.name);
		expect(forWeb).toContain("DATABASE_URL");
		expect(forWeb).toContain("RESEND_API_KEY");
		expect(forWorker).toContain("DATABASE_URL");
		expect(forWorker).not.toContain("RESEND_API_KEY");
	});

	it("prefixes shared-bucket keys but keeps service env names unprefixed", () => {
		const plan = buildPlan({
			snapshot,
			manifest,
			appForService: (s) => (s.name === "web" ? "web" : null),
			valueFor: () => "x",
			sharedPrefix: "ACME_",
		});
		const sharedAdds = plan.changes.filter((c) => c.kind === "add" && c.level === "shared");
		expect(sharedAdds.map((c) => c.name)).toEqual(
			expect.arrayContaining(["ACME_DATABASE_URL", "ACME_RESEND_API_KEY"]),
		);

		const webAdds = plan.changes.filter(
			(c) => c.kind === "add" && c.level === "service" && c.serviceName === "web",
		);
		const dbLink = webAdds.find((c) => c.name === "DATABASE_URL");
		expect(dbLink?.nextValue).toBe("${{shared.ACME_DATABASE_URL}}");
	});
});
