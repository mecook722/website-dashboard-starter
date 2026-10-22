import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { APP_NAMES } from "@repo/config";
import { activeAdapter } from "../adapters/resolve";
import type { EnvTier } from "../adapters/types";
import { loadManifest } from "../manifest";
import { repoRoot } from "../util/paths";

export async function pushCmd(argv: string[]): Promise<number> {
	const tier = (argv.find((a) => a.startsWith("--tier="))?.split("=")[1] ?? "local") as EnvTier;
	const dryRun = argv.includes("--dry-run");
	const manifest = loadManifest();
	const adapter = activeAdapter();
	if (adapter.name === "env") {
		console.log(
			"env-first mode: secrets live in your .env files and your host dashboard (e.g. Railway). Nothing to push.",
		);
		return 0;
	}
	const avail = await adapter.checkAvailable();
	if (!avail.ok) {
		console.error(`✗ ${adapter.name}: ${avail.message}`);
		return 1;
	}

	const managedKeys = new Set(Object.keys(manifest));
	const seen = new Map<string, string>();

	for (const app of APP_NAMES) {
		const path = join(repoRoot(), "apps", app, ".env.local");
		if (!existsSync(path)) continue;
		const content = readFileSync(path, "utf8");
		for (const line of content.split(/\r?\n/)) {
			const m = line.trim().match(/^([A-Z0-9_]+)=(.*)$/);
			if (!m) continue;
			const [, name, value] = m as unknown as [string, string, string];
			if (!managedKeys.has(name)) continue;
			if (value === "" || value === "REPLACE_ME") continue;
			const prev = seen.get(name);
			if (prev !== undefined && prev !== value) {
				console.error(
					`✗ conflict on ${name}: different values in different app .env.local files. Aborting.`,
				);
				return 1;
			}
			seen.set(name, value);
		}
	}

	console.log(
		`Pushing ${seen.size} vars to ${adapter.name} (${tier})${dryRun ? " [dry-run]" : ""}`,
	);
	for (const [name, value] of seen) {
		if (dryRun) {
			console.log(`  → ${name}`);
			continue;
		}
		await adapter.set(name, value, tier);
		console.log(`  ✓ ${name}`);
	}
	return 0;
}
