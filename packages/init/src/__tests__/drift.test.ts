import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { scanResiduals } from "../rename";

/** Walk up from the package dir to the repo root (has turbo.json + docker-compose.yml). */
function repoRoot(): string {
	let dir = process.cwd();
	for (let i = 0; i < 6; i++) {
		if (existsSync(resolve(dir, "turbo.json")) && existsSync(resolve(dir, "docker-compose.yml"))) {
			return dir;
		}
		dir = resolve(dir, "..");
	}
	throw new Error(`repo root not found from ${process.cwd()}`);
}

// The drift guard: every `@repo/` and infra `starter-` token in the live repo
// must be covered by the rename. If a future PR adds an uncovered reference (new
// package filter, new docker service), this fails — which is how the gap that
// PRs #6/#7 quietly reopened gets caught at CI time instead of at setup time.
describe("rename drift guard", () => {
	it("the starter repo has zero rename residuals", () => {
		const residuals = scanResiduals(repoRoot());
		expect(residuals).toEqual([]);
	});
});
