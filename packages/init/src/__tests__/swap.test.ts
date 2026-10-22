import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { applyDocSwap, planDocSwap } from "../swap";

const SOURCE_DIR = "packages/init/templates/product-build";
const ARCHIVE_DIR = "docs/template-development";

let root: string;

/** Write a file at a repo-relative path under the fixture root, creating dirs. */
function put(rel: string, content: string): void {
	const abs = join(root, rel);
	mkdirSync(dirname(abs), { recursive: true });
	writeFileSync(abs, content);
}

function read(rel: string): string {
	return readFileSync(join(root, rel), "utf8");
}

function exists(rel: string): boolean {
	return existsSync(join(root, rel));
}

/** A fresh fixture repo with both root docs and both product-build sources. */
function seedFullRepo(): void {
	put("CLAUDE.md", "OLD CLAUDE (template-dev)");
	put("README.md", "OLD README (template-dev)");
	put(`${SOURCE_DIR}/CLAUDE.md`, "NEW CLAUDE (product-build, @repo/db)");
	put(`${SOURCE_DIR}/README.md`, "NEW README (product-build, starter-repo)");
}

beforeEach(() => {
	root = mkdtempSync(join(tmpdir(), "docswap-"));
});

afterEach(() => {
	rmSync(root, { recursive: true, force: true });
});

describe("planDocSwap", () => {
	it("plans an archive + promote for each top-level doc that has a source", () => {
		seedFullRepo();
		const plan = planDocSwap(root);
		expect(plan).toEqual([
			{ from: "CLAUDE.md", to: `${ARCHIVE_DIR}/CLAUDE.md`, kind: "archive" },
			{ from: `${SOURCE_DIR}/CLAUDE.md`, to: "CLAUDE.md", kind: "promote" },
			{ from: "README.md", to: `${ARCHIVE_DIR}/README.md`, kind: "archive" },
			{ from: `${SOURCE_DIR}/README.md`, to: "README.md", kind: "promote" },
		]);
	});

	it("returns an empty plan when the sources are absent (already swapped)", () => {
		put("CLAUDE.md", "root only");
		expect(planDocSwap(root)).toEqual([]);
	});

	it("promotes without archiving when the root doc is missing", () => {
		put(`${SOURCE_DIR}/CLAUDE.md`, "NEW CLAUDE");
		expect(planDocSwap(root)).toEqual([
			{ from: `${SOURCE_DIR}/CLAUDE.md`, to: "CLAUDE.md", kind: "promote" },
		]);
	});
});

describe("applyDocSwap", () => {
	it("archives the template-dev docs and promotes the product-build docs to root", () => {
		seedFullRepo();
		applyDocSwap(root);

		expect(read("CLAUDE.md")).toBe("NEW CLAUDE (product-build, @repo/db)");
		expect(read("README.md")).toBe("NEW README (product-build, starter-repo)");
		expect(read(`${ARCHIVE_DIR}/CLAUDE.md`)).toBe("OLD CLAUDE (template-dev)");
		expect(read(`${ARCHIVE_DIR}/README.md`)).toBe("OLD README (template-dev)");
		// sources consumed
		expect(exists(`${SOURCE_DIR}/CLAUDE.md`)).toBe(false);
		expect(exists(`${SOURCE_DIR}/README.md`)).toBe(false);
	});

	it("is idempotent: a second run is a no-op (sources already consumed)", () => {
		seedFullRepo();
		applyDocSwap(root);
		const rootClaudeAfterFirst = read("CLAUDE.md");
		const archivedAfterFirst = read(`${ARCHIVE_DIR}/CLAUDE.md`);

		const secondPlan = applyDocSwap(root);
		expect(secondPlan).toEqual([]);
		// the promoted doc is NOT re-archived over itself
		expect(read("CLAUDE.md")).toBe(rootClaudeAfterFirst);
		expect(read(`${ARCHIVE_DIR}/CLAUDE.md`)).toBe(archivedAfterFirst);
	});

	it("writes nothing in dry-run but returns the plan", () => {
		seedFullRepo();
		const plan = applyDocSwap(root, { dryRun: true });

		expect(plan).toHaveLength(4);
		expect(read("CLAUDE.md")).toBe("OLD CLAUDE (template-dev)");
		expect(exists(`${ARCHIVE_DIR}/CLAUDE.md`)).toBe(false);
		expect(exists(`${SOURCE_DIR}/CLAUDE.md`)).toBe(true);
	});
});
