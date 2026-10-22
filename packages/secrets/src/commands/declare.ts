import { readFileSync, writeFileSync } from "node:fs";
import { APP_NAMES, type AppName, type SecretScope } from "@repo/config";
import { activeAdapter } from "../adapters/resolve";
import type { EnvTier } from "../adapters/types";
import { loadManifest } from "../manifest";
import { configEnvPath } from "../util/paths";
import {
	type DeclareInsertOpts,
	__insertIntoSchemaForTest,
	buildEntryText,
	chooseTargetSchema,
} from "./declare.internal";
import { generateCmd } from "./generate";

interface DeclareOpts extends DeclareInsertOpts {
	tier: EnvTier;
	skipPlaceholder: boolean;
}

function parseArgs(argv: string[]): DeclareOpts | { error: string } {
	if (argv.length === 0)
		return {
			error:
				"usage: secrets declare <NAME> --scope <...> [--sensitive] [--required] [--description '...'] [--tier <local|staging|production>] [--no-placeholder]",
		};
	const [nameArg, ...rest] = argv;
	if (!nameArg) return { error: "variable NAME is required" };
	if (!/^[A-Z][A-Z0-9_]*$/.test(nameArg)) {
		return { error: `invalid name: ${nameArg}. Must be UPPER_SNAKE_CASE.` };
	}

	let scope: SecretScope | undefined;
	let sensitive = false;
	let required = false;
	let description: string | undefined;
	let tier: EnvTier = "local";
	let skipPlaceholder = false;

	for (let i = 0; i < rest.length; i++) {
		const arg = rest[i];
		if (arg === "--sensitive") sensitive = true;
		else if (arg === "--required") required = true;
		else if (arg === "--no-placeholder") skipPlaceholder = true;
		else if (arg === "--scope") {
			const next = rest[++i];
			if (!next) return { error: "--scope requires a value" };
			if (next === "shared") {
				scope = "shared";
			} else {
				const parts = next.split(",").map((s) => s.trim()) as AppName[];
				for (const p of parts) {
					if (!APP_NAMES.includes(p)) return { error: `unknown app scope: ${p}` };
				}
				scope = parts;
			}
		} else if (arg === "--description") {
			description = rest[++i];
			if (!description) return { error: "--description requires a value" };
		} else if (arg === "--tier") {
			const next = rest[++i];
			if (!next) return { error: "--tier requires a value" };
			if (next !== "local" && next !== "staging" && next !== "production") {
				return { error: `invalid tier: ${next}` };
			}
			tier = next;
		} else {
			return { error: `unknown argument: ${arg}` };
		}
	}

	if (!scope)
		return { error: "--scope is required (e.g. --scope shared, --scope web, --scope web,worker)" };

	return { name: nameArg, scope, sensitive, description, tier, skipPlaceholder, required };
}

export async function declareCmd(argv: string[]): Promise<number> {
	const parsed = parseArgs(argv);
	if ("error" in parsed) {
		console.error(parsed.error);
		return 1;
	}

	const existing = loadManifest();
	if (existing[parsed.name]) {
		console.error(`✗ ${parsed.name} already declared in packages/config/src/env.ts.`);
		console.error("  Edit env.ts directly if you need to change scope or sensitivity.");
		return 1;
	}

	const envPath = configEnvPath();
	const source = readFileSync(envPath, "utf8");
	const { next, inserted } = __insertIntoSchemaForTest(source, parsed);
	if (!inserted) {
		console.error("✗ could not locate coreSchema/integratedSchema object literal in env.ts.");
		console.error("  Add the following entry manually:");
		console.error(buildEntryText(parsed));
		return 1;
	}
	writeFileSync(envPath, next, "utf8");
	console.log(`✓ added ${parsed.name} to ${chooseTargetSchema(parsed)} in env.ts`);

	console.log("→ regenerating .env.example, .env.template, dev manifest…");
	const gen = await generateCmd([]);
	if (gen !== 0) return gen;

	if (parsed.skipPlaceholder) {
		console.log("ℹ skipped provider placeholder (--no-placeholder)");
		return 0;
	}
	const adapter = activeAdapter();
	const avail = await adapter.checkAvailable();
	if (!avail.ok) {
		console.log(`ℹ placeholder skipped: ${avail.message}`);
		console.log("  The var is declared; create the secret manually when ready.");
		return 0;
	}
	try {
		const { ref, alreadyExisted } = await adapter.createPlaceholder(parsed.name, parsed.tier);
		if (alreadyExisted) {
			console.log(`ℹ ${adapter.name}: item already exists — ref is ${ref}`);
		} else {
			console.log(`✓ ${adapter.name}: placeholder created — ref is ${ref}`);
			console.log(`  ⚠ fill the real value in ${adapter.name} before running secrets:pull`);
		}
	} catch (err) {
		console.error(`⚠ placeholder creation failed: ${(err as Error).message}`);
		console.error("  The var is declared; create the secret manually.");
	}
	console.log("");
	console.log("Next steps:");
	console.log("  1. Fill the real value in your secret manager");
	console.log("  2. bun run secrets:pull");
	console.log("  3. bun run railway:sync");
	return 0;
}
