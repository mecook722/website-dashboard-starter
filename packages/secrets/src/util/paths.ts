import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export function repoRoot(): string {
	const start = dirname(fileURLToPath(import.meta.url));
	let dir = resolve(start);
	while (dir !== "/" && dir.length > 1) {
		if (existsSync(join(dir, "turbo.json"))) return dir;
		const pkg = join(dir, "package.json");
		if (existsSync(pkg)) {
			try {
				const parsed = JSON.parse(readFileSync(pkg, "utf8")) as {
					workspaces?: unknown;
					name?: string;
				};
				if (parsed.workspaces || parsed.name === "starter-repo") return dir;
			} catch {
				// ignore parse errors, keep walking
			}
		}
		dir = dirname(dir);
	}
	throw new Error(
		"Unable to locate repo root (no turbo.json found walking up from secrets package)",
	);
}

export function configEnvPath(): string {
	return join(repoRoot(), "packages", "config", "src", "env.ts");
}

export function envExamplePath(): string {
	return join(repoRoot(), ".env.example");
}

export function envTemplatePath(): string {
	return join(repoRoot(), ".env.template");
}

export function devManifestPath(): string {
	return join(repoRoot(), "apps", "web", "src", "app", "dev", "manifest.data.ts");
}
