import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { AppName } from "@repo/config";

export function repoRoot(): string {
	const start = dirname(fileURLToPath(import.meta.url));
	let dir = resolve(start);
	while (dir !== "/" && dir.length > 1) {
		if (existsSync(join(dir, "turbo.json"))) return dir;
		dir = dirname(dir);
	}
	throw new Error("Unable to locate repo root (no turbo.json found)");
}

export interface RailwayProjectConfig {
	readonly projectId: string;
	readonly serviceMap: Readonly<Record<string, AppName>>;
	// Optional prefix applied to shared-bucket keys at the project level.
	// Container env names on each service stay unprefixed. Useful when multiple
	// repos share one Railway project. Delete the field (or set to "") to opt
	// out. The literal placeholder "<APP>_" shipped in the starter is treated
	// as "no prefix" so users see the field exists without it taking effect
	// until they pick a real prefix.
	readonly sharedPrefix?: string;
}

const PLACEHOLDER_PREFIX = "<APP>_";

export function resolveSharedPrefix(config: RailwayProjectConfig): string {
	const raw = config.sharedPrefix?.trim();
	if (!raw || raw === PLACEHOLDER_PREFIX) return "";
	return raw;
}

export function loadProjectConfig(): RailwayProjectConfig {
	const path = join(repoRoot(), "railway.project.json");
	if (!existsSync(path)) {
		throw new Error(
			`railway.project.json not found at repo root.\nCreate it with the Railway project ID and a service-name → app mapping. Example:\n\n${JSON.stringify(
				{
					projectId: "00000000-0000-0000-0000-000000000000",
					serviceMap: { web: "web", admin: "admin", cms: "cms", worker: "worker" },
				},
				null,
				2,
			)}`,
		);
	}
	const raw = JSON.parse(readFileSync(path, "utf8")) as RailwayProjectConfig;
	if (!raw.projectId) throw new Error("railway.project.json: projectId is required");
	if (!raw.serviceMap) throw new Error("railway.project.json: serviceMap is required");
	return raw;
}
