#!/usr/bin/env bun
import { execSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
/**
 * First-run project initialization wizard.
 * Renames "starter" → your project name across all config, packages, and source.
 *
 * Interactive:     bun run init
 * Non-interactive: bun run init --name acme [--scope @acme] [--systems email,storage] [--secrets none] --yes
 * Preview:         bun run init --name acme --dry-run
 * Check coverage:  bun run init --verify     (CI-friendly; non-zero exit on residuals)
 */
import {
	cancel,
	confirm,
	intro,
	isCancel,
	multiselect,
	note,
	outro,
	select,
	spinner,
	text,
} from "@clack/prompts";
// Relative (not @repo/init) so the rename — which ignores both this file and the
// packages/init source — never has to rewrite the linkage to its own tooling.
import { applyDocSwap, applyRename, scanResiduals } from "../packages/init/src/index.ts";

const REPO_ROOT = new URL("..", import.meta.url).pathname.replace(/\/$/, "");

const VALID_SYSTEMS = [
	"analytics",
	"flags",
	"observability",
	"email",
	"storage",
	"jobs",
	"cms",
	"admin",
];
const VALID_SECRETS = ["none", "doppler"];
const NAME_RE = /^[a-z][a-z0-9-]*$/;
const SCOPE_RE = /^@[a-z][a-z0-9-]*$/;

interface Flags {
	name?: string;
	scope?: string;
	systems?: string[];
	secrets?: string;
	yes: boolean;
	dryRun: boolean;
	verify: boolean;
	repair: boolean;
	help: boolean;
}

function parseArgs(argv: string[]): Flags {
	const f: Flags = { yes: false, dryRun: false, verify: false, repair: false, help: false };
	const value = (inline: string | undefined, next: () => string | undefined) =>
		inline !== undefined ? inline : next();
	for (let i = 0; i < argv.length; i++) {
		const arg = argv[i];
		const [key, inline] = arg.startsWith("--") && arg.includes("=") ? arg.split(/=(.*)/s) : [arg];
		switch (key) {
			case "--yes":
			case "-y":
				f.yes = true;
				break;
			case "--dry-run":
				f.dryRun = true;
				break;
			case "--verify":
				f.verify = true;
				break;
			case "--repair":
				f.repair = true;
				break;
			case "--help":
			case "-h":
				f.help = true;
				break;
			case "--name":
				f.name = value(inline, () => argv[++i]);
				break;
			case "--scope":
				f.scope = value(inline, () => argv[++i]);
				break;
			case "--secrets":
				f.secrets = value(inline, () => argv[++i]);
				break;
			case "--systems": {
				const raw = value(inline, () => argv[++i]) ?? "";
				f.systems = raw
					.split(",")
					.map((s) => s.trim())
					.filter(Boolean);
				break;
			}
		}
	}
	return f;
}

function printHelp(): void {
	console.log(`Project init — rename starter → your project

Usage:
  bun run init                          Interactive wizard (needs a terminal)
  bun run init --name <name> [opts] -y  Non-interactive (for agents/CI)
  bun run init --name <name> --dry-run  Preview the rename, write nothing
  bun run init --verify                 Report any starter references the rename misses (non-zero exit)
  bun run init --repair                 Re-apply the rename (idempotent) after a partial init

Options:
  --name <name>        Project name (lowercase, hyphens)
  --scope <@name>      Package scope replacing @repo (default: @<name>)
  --systems <a,b,c>    Optional systems to record: ${VALID_SYSTEMS.join(", ")}
  --secrets <p>        Secret manager: ${VALID_SECRETS.join(" | ")} (default: doppler)
  --yes, -y            Skip the confirmation prompt
  --dry-run            Print what would change, write nothing
  --verify             Scan for rename residuals and exit
  --repair             Re-run the rename even if already initialized
  --help, -h           This help`);
}

function fail(message: string): never {
	console.error(`✗ ${message}`);
	process.exit(1);
}

const flags = parseArgs(process.argv.slice(2));

if (flags.help) {
	printHelp();
	process.exit(0);
}

// ─── --verify: report rename residuals and exit (CI drift guard / sanity check) ──
if (flags.verify) {
	const residuals = scanResiduals(REPO_ROOT);
	if (residuals.length === 0) {
		console.log("✓ no rename residuals — every @repo/ and infra starter reference is covered");
		process.exit(0);
	}
	console.error(`✗ ${residuals.length} rename residual(s) the rename does not cover:`);
	for (const r of residuals) {
		console.error(`  ${r.rel}:${r.line}  ${r.text}`);
	}
	process.exit(1);
}

// ─── Already-initialized guard (─-repair re-applies the idempotent rename) ───
const markerPath = join(REPO_ROOT, ".initialized");
if (existsSync(markerPath) && !flags.repair) {
	const marker = JSON.parse(readFileSync(markerPath, "utf8")) as {
		projectName: string;
		scope: string;
		enabledSystems: string[];
		secretManager: string;
		initializedAt: string;
	};
	console.log(`\nAlready initialized as "${marker.projectName}"`);
	console.log(`  Scope          : ${marker.scope}`);
	console.log(`  Enabled systems: ${marker.enabledSystems.join(", ") || "core only"}`);
	console.log(`  Secret manager : ${marker.secretManager}`);
	console.log(`  Initialized    : ${new Date(marker.initializedAt).toLocaleDateString()}`);
	console.log("\nRe-run the rename with: bun run init --repair");
	console.log("Next: bun run kickoff\n");
	process.exit(0);
}

// ─── Gather identity: non-interactive (flags) or the interactive wizard ───
const nonInteractive = flags.name !== undefined;

let name: string;
let scope: string;
let systems: string[];
let secretManager: string;
let needsConfirm = false;

if (nonInteractive) {
	name = flags.name as string;
	scope = flags.scope ?? `@${name}`;
	systems = flags.systems ?? [];
	secretManager = flags.secrets ?? "doppler";

	if (!NAME_RE.test(name) || name === "starter" || name === "starter-repo") {
		fail(`invalid --name "${name}" (lowercase letters, numbers, hyphens; not "starter")`);
	}
	if (!SCOPE_RE.test(scope)) fail(`invalid --scope "${scope}" (must be @name format, lowercase)`);
	const badSystem = systems.find((s) => !VALID_SYSTEMS.includes(s));
	if (badSystem) fail(`unknown system "${badSystem}" (valid: ${VALID_SYSTEMS.join(", ")})`);
	if (!VALID_SECRETS.includes(secretManager)) {
		fail(`unknown --secrets "${secretManager}" (valid: ${VALID_SECRETS.join(", ")})`);
	}
} else {
	if (!process.stdin.isTTY) {
		fail(
			"init's wizard needs an interactive terminal. Run it yourself, or non-interactively:\n" +
				"  bun run init --name <name> [--scope @name] [--systems email,storage] [--secrets none] --yes",
		);
	}

	intro("Project Init — rename starter → your project");

	const projectName = await text({
		message: "Project name",
		placeholder: "myapp",
		validate: (v) => {
			if (!v) return "Required";
			if (!NAME_RE.test(v)) return "Lowercase letters, numbers, hyphens only";
			if (v === "starter" || v === "starter-repo") return "Choose a unique name";
		},
	});
	if (isCancel(projectName)) {
		cancel("Aborted.");
		process.exit(0);
	}

	const packageScope = await text({
		message: "Package scope (replaces @repo/ in imports)",
		initialValue: `@${projectName}`,
		validate: (v) => {
			if (!v) return "Required";
			if (!SCOPE_RE.test(v)) return "Must be @name format, lowercase";
		},
	});
	if (isCancel(packageScope)) {
		cancel("Aborted.");
		process.exit(0);
	}

	const enabledSystems = await multiselect({
		message: "Enable optional systems (space to toggle)",
		options: [
			{ value: "analytics", label: "Analytics", hint: "PostHog — packages/analytics" },
			{ value: "flags", label: "Feature Flags", hint: "PostHog — packages/flags" },
			{ value: "observability", label: "Observability", hint: "PostHog — packages/observability" },
			{ value: "email", label: "Email", hint: "Resend — packages/email" },
			{ value: "storage", label: "Storage", hint: "Cloudflare R2 — packages/storage" },
			{ value: "jobs", label: "Jobs", hint: "Cloudflare Queue — packages/jobs" },
			{ value: "cms", label: "CMS", hint: "Payload — apps/cms" },
			{ value: "admin", label: "Admin app", hint: "apps/admin" },
		],
		required: false,
	});
	if (isCancel(enabledSystems)) {
		cancel("Aborted.");
		process.exit(0);
	}

	const secret = await select({
		message: "Secret manager",
		options: [
			{ value: "doppler", label: "Doppler", hint: "doppler CLI (default)" },
			{ value: "none", label: "Env", hint: ".env file — no secret manager" },
		],
	});
	if (isCancel(secret)) {
		cancel("Aborted.");
		process.exit(0);
	}

	name = projectName as string;
	scope = packageScope as string;
	systems = enabledSystems as string[];
	secretManager = secret as string;
	needsConfirm = true;
}

// ─── Preview / confirm ───
note(
	[
		`Project name : ${name}`,
		`Package scope: ${scope}  (replaces @repo/)`,
		`Systems      : ${systems.length ? systems.join(", ") : "core only"}`,
		`Secrets      : ${secretManager}`,
		"",
		"This renames config files, package names, and import paths.",
		"Your source logic is untouched.",
	].join("\n"),
	flags.dryRun ? "Dry run" : "Changes",
);

if (flags.dryRun) {
	const swap = applyDocSwap(REPO_ROOT, { dryRun: true });
	if (swap.length > 0) {
		console.log("\nWould swap top-level docs to the product-build set:");
		for (const m of swap) {
			const verb = m.kind === "archive" ? "archive" : "promote";
			console.log(`  ${verb} ${m.from} → ${m.to}`);
		}
	}
	const changed = applyRename(REPO_ROOT, { name, scope }, { dryRun: true });
	console.log(`\nWould rewrite ${changed.length} file(s):`);
	for (const rel of changed) console.log(`  ${rel}`);
	console.log("\n(dry run — nothing was written)");
	process.exit(0);
}

if (needsConfirm && !flags.yes) {
	const go = await confirm({ message: "Apply?" });
	if (isCancel(go) || !go) {
		cancel("Aborted. Nothing changed.");
		process.exit(0);
	}
}

// ─── Swap the top-level docs to the product-build set, then rename ───
// The doc swap runs BEFORE the rename so the promoted product-build docs flow
// through it (their @repo//starter placeholders get substituted like any file).
// It's idempotent: once the sources are consumed, --repair re-runs are a no-op.
const s = spinner();
const swapped = applyDocSwap(REPO_ROOT);
if (swapped.length > 0) {
	const promoted = swapped.filter((m) => m.kind === "promote").length;
	s.start("Swapping docs to the product-build set");
	s.stop(
		`Promoted ${promoted} doc(s); archived the template-dev versions under docs/template-development/`,
	);
}

// ─── Apply the rename ───
s.start("Renaming starter → project");
const changed = applyRename(REPO_ROOT, { name, scope });
s.stop(`Renamed ${changed.length} file(s)`);

// ─── Regenerate env files (and set the active secret provider) ───
if (existsSync(join(REPO_ROOT, "packages/secrets"))) {
	// `secrets:switch` writes `.secrets-provider` AND regenerates `.env.template` in
	// that provider's format. The "none" choice maps to the `env` provider (.env-first,
	// no secret manager) so the CLI is explicitly set to env mode rather than silently
	// falling back to a default. (Previously "none" only ran `secrets:generate` and never
	// wrote `.secrets-provider`, so the CLI stayed on whatever its default was.)
	const provider = secretManager === "none" ? "env" : secretManager;
	const cmd = `bun run secrets:switch ${provider}`;
	s.start(`Setting secret provider to ${provider}`);
	try {
		execSync(cmd, { cwd: REPO_ROOT, stdio: "pipe" });
		s.stop(`Secret provider set to ${provider}`);
	} catch {
		s.stop(`Run \`${cmd}\` manually`);
	}
}

// ─── Verify completeness ───
const residuals = scanResiduals(REPO_ROOT);
if (residuals.length > 0) {
	console.warn(`\n⚠ ${residuals.length} reference(s) the rename did not cover:`);
	for (const r of residuals) console.warn(`  ${r.rel}:${r.line}  ${r.text}`);
	console.warn("Re-run `bun run init --verify` after fixing, or open an issue upstream.");
}

// ─── Write marker ───
writeFileSync(
	markerPath,
	JSON.stringify(
		{
			projectName: name,
			scope,
			enabledSystems: systems,
			secretManager,
			initializedAt: new Date().toISOString(),
		},
		null,
		2,
	),
);

// ─── Doppler topology scaffold: offer interactively, otherwise guide ───
if (secretManager === "doppler") {
	let scaffolded = false;
	if (needsConfirm && !flags.yes) {
		const go = await confirm({
			message: "Scaffold your Common + per-service Doppler projects now? (needs `doppler login`)",
			initialValue: false,
		});
		if (!isCancel(go) && go) {
			s.start("Scaffolding Doppler projects");
			try {
				execSync("bun run doppler:bootstrap", { cwd: REPO_ROOT, stdio: "pipe" });
				s.stop("Doppler projects scaffolded (fill the REPLACE_ME placeholders in the dashboard)");
				scaffolded = true;
			} catch {
				s.stop("Scaffold skipped — run `bun run doppler:bootstrap` once `doppler login` is done");
			}
		}
	}
	if (!scaffolded) {
		note(
			[
				"Scaffold your Doppler projects (Common + per-service):",
				"  bun run doppler:bootstrap",
				"Then print the Railway wiring map:",
				"  bun run secrets:railway-plan",
			].join("\n"),
			"Doppler",
		);
	}
}

// ─── Done ───
outro(
	[
		`Project initialized as "${name}"`,
		"",
		"Next steps:",
		"  bun install          (workspace names changed)",
		"  bun run kickoff",
		"  bun run dev",
		"",
		"Or describe what you're building:",
		"  /product-frame",
	].join("\n"),
);
