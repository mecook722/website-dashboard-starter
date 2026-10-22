import { loadManifest } from "../manifest";
import { type TopologyPlan, planTopology } from "../topology";

// Prints the Doppler → Railway integration wiring map for the Common +
// per-service topology. This is *guidance*, not automation: the Doppler↔Railway
// OAuth connection is a one-time dashboard step, so we tell the user exactly
// which Doppler project to point at which Railway service. Pure + read-only —
// derives everything from `planTopology` (no Doppler/Railway calls).

function parsePrefix(argv: string[]): string {
	for (let i = 0; i < argv.length; i++) {
		if (argv[i] === "--project") return argv[++i] ?? "";
	}
	return process.cwd().split("/").pop() ?? "starter";
}

function railwayTargetFor(
	plan: TopologyPlan,
	role: TopologyPlan["projects"][number]["role"],
): string {
	return role === "common" ? "all services (project-shared variables)" : `${role} service`;
}

export function formatRailwayPlan(plan: TopologyPlan): string {
	const rows = plan.projects.map((p) => ({
		project: p.project,
		target: railwayTargetFor(plan, p.role),
		count: p.vars.length,
	}));
	const projWidth = Math.max(14, ...rows.map((r) => r.project.length));
	const targetWidth = Math.max(12, ...rows.map((r) => r.target.length));

	const lines: string[] = [];
	lines.push("Doppler → Railway wiring (Common + per-service topology)");
	lines.push("");
	lines.push(
		"Create one Doppler integration sync per row (Doppler dashboard → Integrations → Railway):",
	);
	lines.push("");
	lines.push(
		`  ${"Doppler project".padEnd(projWidth)}  →  ${"Railway target".padEnd(targetWidth)}  vars`,
	);
	lines.push(`  ${"─".repeat(projWidth + targetWidth + 11)}`);
	for (const r of rows) {
		lines.push(`  ${r.project.padEnd(projWidth)}  →  ${r.target.padEnd(targetWidth)}  ${r.count}`);
	}
	lines.push("");
	lines.push("Notes:");
	lines.push(
		"  - The Common sync feeds every service (shared values). If your Railway plan can't target",
	);
	lines.push("    project-shared variables directly, sync Common into each service instead.");
	lines.push("  - Each <prefix>-<service> sync targets only that Railway service.");
	lines.push(
		`  - Sync the deployment tiers (${plan.tiers.join("/")}) per environment; personal dev pulls`,
	);
	lines.push("    Common(dev) + <service>(dev) locally (see bun run secrets:pull).");
	lines.push("  - Adjust the Railway service names above if yours differ from the app folders.");
	return lines.join("\n");
}

export async function railwayPlanCmd(argv: string[]): Promise<number> {
	const base = parsePrefix(argv);
	const manifest = loadManifest();
	const plan = planTopology(manifest, base, ["dev", "stg", "prd"]);
	console.log(formatRailwayPlan(plan));
	return 0;
}
