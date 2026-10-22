import { APP_NAMES, type AppName, type EnvManifest } from "@repo/config";

// Pure planning for the Doppler → Railway secrets topology (topology C):
// a "Common" Doppler project holding the shared vars, plus one project per
// service holding that service's own vars. The plan is derived entirely from
// the manifest `scope`, so it's deterministic and unit-testable without ever
// touching the Doppler CLI.
//
// Placement rule (manifest `scope` → Doppler project):
//   "shared"            → the Common project
//   [single service]    → that service's project
//   [subset of services] → each listed service's project (duplicated; the
//                          per-service value is set independently in each, which
//                          is what enables the same var name to hold a different
//                          value per service, e.g. NEXT_PUBLIC_SITE_URL)

export type ProjectRole = "common" | AppName;

export interface ProjectPlan {
	readonly role: ProjectRole;
	/** Full Doppler project name, e.g. `myapp-common` / `myapp-web`. */
	readonly project: string;
	/** Var names placed in this project, sorted. */
	readonly vars: readonly string[];
}

export interface TopologyPlan {
	/** Project-name prefix (repo basename by default). */
	readonly base: string;
	readonly tiers: readonly string[];
	/** Common first, then each service that has ≥1 service-specific var. */
	readonly projects: readonly ProjectPlan[];
}

export function projectName(base: string, role: ProjectRole): string {
	return role === "common" ? `${base}-common` : `${base}-${role}`;
}

export function planTopology(
	manifest: EnvManifest,
	base: string,
	tiers: readonly string[],
): TopologyPlan {
	const sorted = (names: string[]): string[] => [...names].sort();

	const commonVars = sorted(
		Object.values(manifest)
			.filter((m) => m.scope === "shared")
			.map((m) => m.name),
	);

	const projects: ProjectPlan[] = [
		{ role: "common", project: projectName(base, "common"), vars: commonVars },
	];

	for (const app of APP_NAMES) {
		const vars = sorted(
			Object.values(manifest)
				.filter((m) => m.scope !== "shared" && m.scope.includes(app))
				.map((m) => m.name),
		);
		// Skip services with no service-specific vars — they only consume Common,
		// so they need no project of their own. Re-running after declaring such a
		// var will create it.
		if (vars.length === 0) continue;
		projects.push({ role: app, project: projectName(base, app), vars });
	}

	return { base, tiers: [...tiers], projects };
}

export interface AppPullGroup {
	readonly role: ProjectRole;
	readonly project: string;
	readonly vars: readonly string[];
}

// Which Doppler projects an app pulls from, and which vars come from each:
// shared vars from the Common project, the app's own vars from its service
// project. The union of all group vars equals `manifestForApp(manifest, app)`.
// Used by `secrets:pull` to merge Common + per-service values into one .env.
export function appPullGroups(manifest: EnvManifest, base: string, app: AppName): AppPullGroup[] {
	const select = (pred: (scope: EnvManifest[string]["scope"]) => boolean): string[] =>
		Object.values(manifest)
			.filter((m) => pred(m.scope))
			.map((m) => m.name)
			.sort();

	const shared = select((scope) => scope === "shared");
	const own = select((scope) => scope !== "shared" && scope.includes(app));

	const groups: AppPullGroup[] = [];
	if (shared.length > 0)
		groups.push({ role: "common", project: projectName(base, "common"), vars: shared });
	if (own.length > 0) groups.push({ role: app, project: projectName(base, app), vars: own });
	return groups;
}
