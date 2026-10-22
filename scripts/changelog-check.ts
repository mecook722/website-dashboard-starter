#!/usr/bin/env bun
/**
 * changelog:check — keeps CHANGELOG.md and changelog/manifest.json in sync and validates the
 * manifest shape. Dependency-free on purpose (valibot is not resolvable at the repo root), so it
 * always runs in `check:ci` regardless of which workspaces are installed.
 *
 * Checks:
 *   1. manifest.json parses and is { schemaVersion: number, entries: Entry[] }.
 *   2. Each entry has the required fields with the right types and allowed enum values.
 *   3. Entry ids are unique and kebab-case; dates are YYYY-MM-DD.
 *   4. Parity: every manifest id appears as `<!-- changelog-id: ID -->` in CHANGELOG.md, and
 *      every id marker in CHANGELOG.md has a matching manifest entry.
 *
 * Exits non-zero, listing every problem, on failure.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(import.meta.dir, "..");
const MANIFEST_PATH = join(ROOT, "changelog", "manifest.json");
const CHANGELOG_PATH = join(ROOT, "CHANGELOG.md");

const ENTRY_TYPES = ["added", "changed", "deprecated", "removed", "fixed", "security"] as const;
const RISK_LEVELS = ["none", "low", "medium", "high"] as const;
const RECOMMENDATIONS = ["required", "recommended", "optional", "skip"] as const;

const ID_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const ID_MARKER_RE = /<!--\s*changelog-id:\s*([a-z0-9-]+)\s*-->/g;

const problems: string[] = [];
const fail = (msg: string): void => {
	problems.push(msg);
};

function isObject(v: unknown): v is Record<string, unknown> {
	return typeof v === "object" && v !== null && !Array.isArray(v);
}

function isOneOf(value: unknown, allowed: readonly string[]): value is string {
	return typeof value === "string" && allowed.includes(value);
}

function validateAdopt(raw: unknown, where: string): void {
	if (!isObject(raw)) {
		fail(`${where}: missing or not an object`);
		return;
	}
	if (typeof raw.applicable !== "boolean") fail(`${where}.applicable: must be a boolean`);
	if (typeof raw.automatic !== "boolean") fail(`${where}.automatic: must be a boolean`);
	if (!isOneOf(raw.recommendation, RECOMMENDATIONS))
		fail(`${where}.recommendation: must be one of ${RECOMMENDATIONS.join(", ")}`);
	if (typeof raw.action !== "string" || raw.action.length === 0)
		fail(`${where}.action: must be a non-empty string`);
	if (!Array.isArray(raw.files) || raw.files.some((f) => typeof f !== "string"))
		fail(`${where}.files: must be an array of strings`);
	if (!isOneOf(raw.risk, RISK_LEVELS))
		fail(`${where}.risk: must be one of ${RISK_LEVELS.join(", ")}`);
}

function validateRefs(raw: unknown, where: string): void {
	if (raw === undefined) return; // refs are optional
	if (!isObject(raw)) {
		fail(`${where}: must be an object when present`);
		return;
	}
	if (raw.pr !== undefined && typeof raw.pr !== "number") fail(`${where}.pr: must be a number`);
	if (raw.commit !== undefined && typeof raw.commit !== "string")
		fail(`${where}.commit: must be a string`);
	if (raw.decision !== undefined && typeof raw.decision !== "number")
		fail(`${where}.decision: must be a number`);
}

/** Returns the entry's id if it is a usable string, else null. */
function validateEntry(raw: unknown, idx: number): string | null {
	const where = `entries[${idx}]`;
	if (!isObject(raw)) {
		fail(`${where}: not an object`);
		return null;
	}
	const id = raw.id;
	if (typeof id !== "string" || !ID_RE.test(id))
		fail(`${where}.id: missing or not a kebab-case slug (got ${JSON.stringify(id)})`);
	if (typeof raw.date !== "string" || !DATE_RE.test(raw.date))
		fail(`${where}.date: must be YYYY-MM-DD (got ${JSON.stringify(raw.date)})`);
	if (typeof raw.version !== "string" || raw.version.length === 0)
		fail(`${where}.version: must be a non-empty string ("Unreleased" or a semver)`);
	if (!isOneOf(raw.type, ENTRY_TYPES))
		fail(`${where}.type: must be one of ${ENTRY_TYPES.join(", ")}`);
	if (typeof raw.area !== "string" || raw.area.length === 0)
		fail(`${where}.area: must be a non-empty string`);
	if (typeof raw.title !== "string" || raw.title.length === 0)
		fail(`${where}.title: must be a non-empty string`);
	if (typeof raw.description !== "string" || raw.description.length === 0)
		fail(`${where}.description: must be a non-empty string`);
	validateAdopt(raw.adopt, `${where}.adopt`);
	validateRefs(raw.refs, `${where}.refs`);
	return typeof id === "string" ? id : null;
}

function readOrExit(path: string, label: string): string {
	try {
		return readFileSync(path, "utf8");
	} catch (err) {
		console.error(`✗ Could not read ${label} (${path}): ${(err as Error).message}`);
		process.exit(1);
	}
}

// 1. Parse the manifest.
let manifestRaw: unknown;
try {
	manifestRaw = JSON.parse(readOrExit(MANIFEST_PATH, "changelog manifest"));
} catch (err) {
	console.error(`✗ changelog/manifest.json is not valid JSON: ${(err as Error).message}`);
	process.exit(1);
}
if (!isObject(manifestRaw)) {
	console.error("✗ changelog/manifest.json must be a JSON object");
	process.exit(1);
}
if (manifestRaw.schemaVersion !== 1) fail("schemaVersion: must be the integer 1");
const entries = manifestRaw.entries;
if (!Array.isArray(entries)) {
	console.error("✗ changelog/manifest.json: `entries` must be an array");
	process.exit(1);
}

// 2 + 3. Validate each entry and collect unique ids.
const ids = new Set<string>();
entries.forEach((entry, i) => {
	const id = validateEntry(entry, i);
	if (id === null) return;
	if (ids.has(id)) fail(`duplicate entry id: ${id}`);
	ids.add(id);
});

// 4. Parity between manifest ids and CHANGELOG.md markers.
const changelog = readOrExit(CHANGELOG_PATH, "CHANGELOG.md");
const markerIds = new Set<string>();
for (const match of changelog.matchAll(ID_MARKER_RE)) markerIds.add(match[1]);

for (const id of ids)
	if (!markerIds.has(id))
		fail(`manifest id "${id}" has no <!-- changelog-id: ${id} --> marker in CHANGELOG.md`);
for (const id of markerIds)
	if (!ids.has(id))
		fail(`CHANGELOG.md marker "${id}" has no matching entry in changelog/manifest.json`);

if (problems.length > 0) {
	console.error(`✗ changelog:check found ${problems.length} problem(s):`);
	for (const p of problems) console.error(`  - ${p}`);
	process.exit(1);
}

console.log(
	`✓ changelog:check passed — ${ids.size} entr${ids.size === 1 ? "y" : "ies"}, manifest and CHANGELOG.md in sync`,
);
