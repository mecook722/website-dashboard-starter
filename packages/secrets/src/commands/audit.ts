import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { loadManifest } from "../manifest";
import { repoRoot } from "../util/paths";
import { run } from "../util/shell";
import { type Reference, extractReferences } from "./audit.internal";

const IGNORE_DIRS = new Set([
	"node_modules",
	".next",
	".turbo",
	"dist",
	".vercel",
	".git",
	"coverage",
]);

// Node built-ins and well-known runtime env vars that should never require declaration.
const ALLOWLIST = new Set([
	"NODE_ENV",
	"PATH",
	"HOME",
	"USER",
	"PWD",
	"SHELL",
	"LANG",
	"LC_ALL",
	"TERM",
	"CI",
	"GITHUB_ACTIONS",
	"npm_lifecycle_script",
	"npm_lifecycle_event",
	"NEXT_RUNTIME",
	"NEXT_PHASE",
	"TURBO_HASH",
	"VERCEL",
	"VERCEL_ENV",
	"VERCEL_URL",
	"RAILWAY_ENVIRONMENT",
	"RAILWAY_ENVIRONMENT_NAME",
	"RAILWAY_SERVICE_NAME",
	"RAILWAY_PROJECT_ID",
	"RAILWAY_API_TOKEN",
	"DEV_STATUS_ENABLED",
	"SECRETS_PROVIDER",
]);

function* walk(dir: string, root: string): Generator<string> {
	let entries: string[];
	try {
		entries = readdirSync(dir);
	} catch {
		return;
	}
	for (const entry of entries) {
		if (IGNORE_DIRS.has(entry)) continue;
		const full = join(dir, entry);
		let s: ReturnType<typeof statSync>;
		try {
			s = statSync(full);
		} catch {
			continue;
		}
		if (s.isDirectory()) {
			yield* walk(full, root);
		} else if (/\.(ts|tsx|mts|cts|js|jsx|mjs|cjs)$/.test(entry) && !entry.endsWith(".d.ts")) {
			yield full;
		}
	}
}

function stagedFiles(): string[] | null {
	const res = run("git", ["diff", "--name-only", "--cached"]);
	if (res.code !== 0) return null;
	return res.stdout
		.split("\n")
		.map((s) => s.trim())
		.filter(Boolean);
}

/** Read a file's staged (index) content via `git show :<path>`. Returns null if not in index. */
function readStagedContent(root: string, relativePath: string): string | null {
	const res = run("git", ["show", `:${relativePath}`]);
	if (res.code !== 0) return null;
	return res.stdout;
}

export async function auditCmd(argv: string[]): Promise<number> {
	const staged = argv.includes("--staged");
	const manifest = loadManifest();
	const root = repoRoot();

	const undeclared = new Map<string, Reference[]>();
	const dynamicRefs: Reference[] = [];

	if (staged) {
		const list = stagedFiles();
		if (list === null) {
			console.error("✗ git unavailable; cannot audit --staged");
			return 1;
		}
		for (const relativePath of list) {
			if (!/\.(ts|tsx|mts|cts|js|jsx|mjs|cjs)$/.test(relativePath)) continue;
			if (relativePath.endsWith(".d.ts")) continue;
			const fullPath = join(root, relativePath);
			if (
				fullPath.includes("packages/secrets/src") ||
				fullPath.includes("packages/railway/src") ||
				fullPath.includes("/__tests__/") ||
				fullPath.endsWith(".test.ts") ||
				fullPath.endsWith(".test.tsx") ||
				fullPath.endsWith(".spec.ts")
			)
				continue;
			// Read from git index, not working tree
			const content = readStagedContent(root, relativePath);
			if (content === null) continue; // deleted in staging area
			const { statics, dynamic } = extractReferences(fullPath, content);
			for (const ref of statics) {
				if (ALLOWLIST.has(ref.name)) continue;
				if (manifest[ref.name]) continue;
				const existing = undeclared.get(ref.name) ?? [];
				existing.push(ref);
				undeclared.set(ref.name, existing);
			}
			dynamicRefs.push(...dynamic);
		}
	} else {
		const apps = join(root, "apps");
		const packages = join(root, "packages");
		const files = [...walk(apps, root), ...walk(packages, root)].filter((f) => {
			if (f.includes("packages/secrets/src")) return false;
			if (f.includes("packages/railway/src")) return false;
			if (f.includes("/__tests__/")) return false;
			if (f.endsWith(".test.ts") || f.endsWith(".test.tsx") || f.endsWith(".spec.ts")) return false;
			return true;
		});
		for (const file of files) {
			const content = readFileSync(file, "utf8");
			const { statics, dynamic } = extractReferences(file, content);
			for (const ref of statics) {
				if (ALLOWLIST.has(ref.name)) continue;
				if (manifest[ref.name]) continue;
				const list = undeclared.get(ref.name) ?? [];
				list.push(ref);
				undeclared.set(ref.name, list);
			}
			dynamicRefs.push(...dynamic);
		}
	}

	if (undeclared.size === 0) {
		if (dynamicRefs.length > 0) {
			console.log(`ℹ ${dynamicRefs.length} dynamic process.env reference(s) (not audited).`);
		}
		console.log("✓ secrets:audit passed — no undeclared env vars.");
		return 0;
	}

	for (const [name, refs] of undeclared) {
		console.error(`✗ ${name}`);
		for (const ref of refs) {
			console.error(`  referenced at ${relative(root, ref.file)}:${ref.line}`);
		}
		console.error("  not declared in packages/config/src/env.ts");
		console.error(
			`  fix: bun run secrets:declare ${name} --scope <shared|web|admin|cms|worker> [--sensitive]`,
		);
		console.error("");
	}
	const total = Array.from(undeclared.values()).reduce((sum, refs) => sum + refs.length, 0);
	console.error(`${total} undeclared references across ${undeclared.size} variable(s).`);
	return 1;
}
