import { readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join, relative, sep } from "node:path";

export interface RenameIdentity {
	/** Project name replacing the "starter" base (e.g. "acme"). */
	readonly name: string;
	/** Package scope replacing "@repo" — includes the leading @ (e.g. "@acme"). */
	readonly scope: string;
}

const SCOPE_TOKEN = "@repo/";

/**
 * Apply the canonical starter → project substitutions to one file's content.
 *
 * - `@repo/` is a globally-unique scope token, replaced everywhere.
 * - "Universal" starter substitutions are anchored to specific contexts
 *   (`starter-repo`, `op://starter/`, `POSTGRES_USER: starter`, …) so they are
 *   safe in any file — they cannot touch prose or `ai_starter_repo` URLs.
 * - The greedy resource-name families (`starter-<svc>`, `starter_<svc>`) only run
 *   on infra files, where every `starter-…` is a resource name, not prose.
 */
export function renameContent(
	content: string,
	id: RenameIdentity,
	opts: { readonly infra?: boolean } = {},
): string {
	let out = content.split(SCOPE_TOKEN).join(`${id.scope}/`);

	// Universal, context-anchored substitutions — safe in any file.
	out = out
		.replace(/\bstarter-repo\b/g, id.name)
		.replace(/(op:\/\/)starter(?=\/)/g, `$1${id.name}`)
		.replace(/(POSTGRES_(?:USER|PASSWORD|DB):\s*)starter\b/g, `$1${id.name}`)
		.replace(/(MINIO_ROOT_USER:\s*)starter\b/g, `$1${id.name}`)
		.replace(/(-U\s+)starter\b/g, `$1${id.name}`)
		.replace(/(:\/\/)starter:starter(?=@)/g, `$1${id.name}:${id.name}`)
		.replace(/(PG_DB=")starter(?=")/g, `$1${id.name}`)
		.replace(/(VAULT = ")starter(?=")/g, `$1${id.name}`);

	if (opts.infra) {
		// Resource-name families: catch any starter-<svc> / starter_<svc> (current
		// and future) so new infra never silently escapes the rename.
		out = out
			.replace(/\bstarter-([a-z0-9][a-z0-9-]*)/g, `${id.name}-$1`)
			.replace(/\bstarter_([a-z0-9][a-z0-9_]*)/g, `${id.name}_$1`)
			.replace(/(minio:9000\s+)starter\b/g, `$1${id.name}`)
			// bare username in console-credential displays, e.g. "(starter / …-password)"
			.replace(/\bstarter(?= \/ )/g, id.name);
	}

	return out;
}

// Directories never walked.
const IGNORE_DIRS = new Set(["node_modules", ".git", ".next", ".turbo", "dist"]);
// Relative-path prefixes excluded: the rename machinery itself, the changelog
// (documents the upstream starter), and local/generated artifacts.
const IGNORE_PREFIXES = [
	"packages/init",
	"changelog",
	".claude",
	".deciduous",
	"coverage",
	"playwright-report",
	"test-results",
];
// Excluded basenames + exact relative paths.
const IGNORE_BASENAMES = new Set(["bun.lock", "CHANGELOG.md", ".initialized"]);
const IGNORE_RELS = new Set(["scripts/init.ts", "docs/graph-data.json"]);

// Files the rename substitutes into (by extension).
const TARGET_EXTENSIONS = [
	".ts",
	".tsx",
	".mts",
	".json",
	".yml",
	".yaml",
	".toml",
	".sh",
	".md",
	".css",
];

// Text extensions the residual scan reads (superset of TARGET_EXTENSIONS) — keeps
// the scan off binary files like images or the local graph database.
const SCANNABLE_EXTENSIONS = [
	...TARGET_EXTENSIONS,
	".js",
	".jsx",
	".mjs",
	".cjs",
	".scss",
	".html",
	".txt",
	".env",
];

// Files that additionally receive the infra resource-name families.
const INFRA_RELS = new Set(["docker-compose.yml", "scripts/kickoff.sh", "wrangler.toml"]);

function toRel(repoRoot: string, abs: string): string {
	return relative(repoRoot, abs).split(sep).join("/");
}

function isIgnored(rel: string, basename: string): boolean {
	if (IGNORE_BASENAMES.has(basename)) return true;
	if (IGNORE_RELS.has(rel)) return true;
	return IGNORE_PREFIXES.some((p) => rel === p || rel.startsWith(`${p}/`));
}

function isInfra(rel: string): boolean {
	return INFRA_RELS.has(rel) || rel.startsWith(".github/workflows/");
}

/** Every non-ignored file under the repo, regardless of extension. */
function walkRepo(repoRoot: string): Array<{ path: string; rel: string }> {
	const out: Array<{ path: string; rel: string }> = [];
	const walk = (dir: string): void => {
		for (const entry of readdirSync(dir)) {
			const abs = join(dir, entry);
			const rel = toRel(repoRoot, abs);
			if (IGNORE_DIRS.has(entry)) continue;
			if (isIgnored(rel, entry)) continue;
			if (statSync(abs).isDirectory()) {
				walk(abs);
			} else {
				out.push({ path: abs, rel });
			}
		}
	};
	walk(repoRoot);
	return out;
}

export interface TargetFile {
	readonly path: string;
	readonly rel: string;
	readonly infra: boolean;
}

/** The files the rename will substitute into (walkRepo filtered to target extensions). */
export function resolveTargets(repoRoot: string): TargetFile[] {
	return walkRepo(repoRoot)
		.filter((f) => TARGET_EXTENSIONS.some((ext) => f.rel.endsWith(ext)))
		.map((f) => ({ path: f.path, rel: f.rel, infra: isInfra(f.rel) }));
}

/** Apply the rename across the repo. Returns the relative paths that changed. */
export function applyRename(
	repoRoot: string,
	id: RenameIdentity,
	opts: { readonly dryRun?: boolean } = {},
): string[] {
	const changed: string[] = [];
	for (const target of resolveTargets(repoRoot)) {
		const content = readFileSync(target.path, "utf8");
		const next = renameContent(content, id, { infra: target.infra });
		if (next !== content) {
			changed.push(target.rel);
			if (!opts.dryRun) writeFileSync(target.path, next);
		}
	}
	return changed;
}

export interface Residual {
	readonly rel: string;
	readonly line: number;
	readonly text: string;
}

// Sentinel identity used to simulate a rename when scanning for residuals.
const SENTINEL: RenameIdentity = { name: "renamedproject", scope: "@renamedscope" };

/**
 * Find starter references the rename would NOT clean up:
 *   - `@repo/` in any file the rename doesn't process (wrong extension / ignored
 *     location) — `@repo/` is never prose, so this is always a real miss.
 *   - `starter-…` / `starter_…` left in an infra file after a simulated rename.
 *
 * Empty result = the rename is complete for this repo. Used by `init --verify`
 * and the CI drift guard so new infra/packages can't silently reopen the gap.
 */
export function scanResiduals(repoRoot: string): Residual[] {
	const residuals: Residual[] = [];
	const targetRels = new Set(resolveTargets(repoRoot).map((t) => t.rel));

	for (const file of walkRepo(repoRoot)) {
		if (!SCANNABLE_EXTENSIONS.some((ext) => file.rel.endsWith(ext))) continue;
		const content = readFileSync(file.path, "utf8");
		const inFileset = targetRels.has(file.rel);

		content.split("\n").forEach((line, i) => {
			// `@repo/` anywhere the rename won't reach.
			if (!inFileset && line.includes(SCOPE_TOKEN)) {
				residuals.push({ rel: file.rel, line: i + 1, text: line.trim() });
			}
		});

		// Infra files: simulate the rename and flag any starter token left behind.
		if (inFileset && isInfra(file.rel)) {
			const renamed = renameContent(content, SENTINEL, { infra: true });
			renamed.split("\n").forEach((line, i) => {
				if (/\bstarter[-_]/.test(line)) {
					residuals.push({ rel: file.rel, line: i + 1, text: line.trim() });
				}
			});
		}
	}

	return residuals;
}
