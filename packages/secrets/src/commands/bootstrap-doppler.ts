import { loadManifest } from "../manifest";
import { type TopologyPlan, planTopology } from "../topology";
import { has, run } from "../util/shell";

// Bootstrap the Doppler projects that match this repo's env manifest, using
// topology C: a "Common" project (shared vars) + one project per service
// (web/admin/cms/worker) holding that service's own vars. Each project gets
// dev/stg/prd configs and REPLACE_ME placeholders for the vars routed to it.
//
// Idempotent: skips creation if the project / config / secret already exists.
// Safe to re-run after declaring new env vars to backfill the missing entries.
//
// Defaults:
//   project prefix: <basename of repo root>  (projects: <prefix>-common, <prefix>-web, …)
//   configs:        dev, stg, prd  (matches the EnvTier mapping in adapters/doppler.ts)
//   secret values:  REPLACE_ME placeholder (caller fills in real values via the
//                   Doppler dashboard or `doppler secrets set`)
//
// The placement of vars across projects is computed by the pure `planTopology`
// (../topology) so it stays deterministic and unit-tested.

interface BootstrapOptions {
	/** Project-name prefix; projects are `<base>-<role>`. */
	readonly base: string;
	readonly tiers: readonly ("dev" | "stg" | "prd")[];
	readonly dryRun: boolean;
	readonly skipExisting: boolean;
}

function parseArgs(argv: string[]): BootstrapOptions {
	let base = "";
	const tiers: ("dev" | "stg" | "prd")[] = [];
	let dryRun = false;
	let skipExisting = true;

	for (let i = 0; i < argv.length; i++) {
		const arg = argv[i];
		if (arg === "--project") {
			base = argv[++i] ?? "";
		} else if (arg === "--tier") {
			const value = argv[++i];
			if (value === "dev" || value === "stg" || value === "prd") tiers.push(value);
		} else if (arg === "--dry-run") {
			dryRun = true;
		} else if (arg === "--overwrite") {
			skipExisting = false;
		}
	}

	if (base === "") {
		base = process.cwd().split("/").pop() ?? "starter";
	}
	const finalTiers = tiers.length > 0 ? tiers : (["dev", "stg", "prd"] as const);
	return { base, tiers: finalTiers, dryRun, skipExisting };
}

function ensureDoppler(): string | null {
	if (!has("doppler")) {
		return "Doppler CLI not installed. Install: https://docs.doppler.com/docs/cli-install";
	}
	const whoami = run("doppler", ["me"]);
	if (whoami.code !== 0) {
		return "Not logged in to Doppler. Run: doppler login";
	}
	return null;
}

function projectExists(project: string): boolean {
	const res = run("doppler", ["projects", "get", project, "--json"]);
	return res.code === 0;
}

function configExists(project: string, config: string): boolean {
	const res = run("doppler", ["configs", "get", config, "--project", project, "--json"]);
	return res.code === 0;
}

function secretExists(project: string, config: string, name: string): boolean {
	const res = run("doppler", [
		"secrets",
		"get",
		name,
		"--project",
		project,
		"--config",
		config,
		"--plain",
	]);
	return res.code === 0;
}

function createProject(project: string, dryRun: boolean): void {
	if (dryRun) {
		console.log(`[dry-run] doppler projects create ${project}`);
		return;
	}
	const res = run("doppler", ["projects", "create", project, "--silent"]);
	if (res.code !== 0) {
		throw new Error(`Failed to create Doppler project ${project}: ${res.stderr}`);
	}
}

function createConfig(project: string, config: string, dryRun: boolean): void {
	if (dryRun) {
		console.log(`[dry-run] doppler configs create ${config} (project=${project})`);
		return;
	}
	const res = run("doppler", ["configs", "create", config, "--project", project, "--silent"]);
	if (res.code !== 0) {
		// Doppler creates dev/stg/prd configs by default; an "already exists" error is benign.
		if (!/already exists/i.test(res.stderr)) {
			throw new Error(`Failed to create Doppler config ${config}: ${res.stderr}`);
		}
	}
}

function setPlaceholder(project: string, config: string, name: string, dryRun: boolean): void {
	if (dryRun) {
		console.log(`[dry-run] doppler secrets set ${name}=REPLACE_ME (${project}/${config})`);
		return;
	}
	const res = run("doppler", [
		"secrets",
		"set",
		name,
		"REPLACE_ME",
		"--project",
		project,
		"--config",
		config,
		"--silent",
	]);
	if (res.code !== 0) {
		throw new Error(`Failed to set ${name} in ${project}/${config}: ${res.stderr}`);
	}
}

function printPlanHeader(plan: TopologyPlan, dryRun: boolean): void {
	const totalVars = plan.projects.reduce((n, p) => n + p.vars.length, 0);
	console.log("Topology: Common + per-service Doppler projects");
	console.log(`Prefix:   ${plan.base}`);
	console.log(`Tiers:    ${plan.tiers.join(", ")}`);
	console.log(
		`Projects: ${plan.projects.length} (${plan.projects.map((p) => p.project).join(", ")})`,
	);
	console.log(`Vars:     ${totalVars} placements from manifest`);
	if (dryRun) console.log("Mode:     dry-run (no Doppler calls)");
	console.log("");
}

export async function bootstrapDopplerCmd(argv: string[]): Promise<number> {
	const opts = parseArgs(argv);
	const manifest = loadManifest();
	const plan = planTopology(manifest, opts.base, opts.tiers);

	if (!opts.dryRun) {
		const reason = ensureDoppler();
		if (reason) {
			console.error(`✗ ${reason}`);
			return 1;
		}
	}

	printPlanHeader(plan, opts.dryRun);

	for (const proj of plan.projects) {
		const exists = !opts.dryRun && projectExists(proj.project);
		console.log(
			`${proj.project}  [${proj.role}]  ${proj.vars.length} vars  ${exists ? "(exists)" : "(create)"}`,
		);
		if (!exists) createProject(proj.project, opts.dryRun);

		for (const tier of plan.tiers) {
			if (opts.dryRun || !configExists(proj.project, tier)) {
				createConfig(proj.project, tier, opts.dryRun);
			}

			let added = 0;
			let skipped = 0;
			for (const name of proj.vars) {
				if (!opts.dryRun && opts.skipExisting && secretExists(proj.project, tier, name)) {
					skipped++;
					continue;
				}
				setPlaceholder(proj.project, tier, name, opts.dryRun);
				added++;
			}
			console.log(`    ${tier}: +${added} placeholders, =${skipped} skipped`);
		}
		console.log("");
	}

	console.log("Next steps:");
	console.log(
		"  1. Fill the REPLACE_ME placeholders with real values in https://dashboard.doppler.com",
	);
	console.log(
		`  2. Wire Doppler → Railway: ${plan.base}-common → all services; each ${plan.base}-<service> → its Railway service`,
	);
	console.log("  3. bun run secrets:switch doppler   # if not already on doppler");
	return 0;
}
