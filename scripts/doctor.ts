#!/usr/bin/env bun
import { execSync } from "node:child_process";
// Relative (not @repo/init) so the init rename never has to rewrite the linkage
// to its own ignored tooling.
import { archAdvisory } from "../packages/init/src/index.ts";

/**
 * Toolchain diagnostics. Currently checks for the Rosetta arch trap — run it
 * standalone (`bun run doctor`) or as a non-fatal kickoff preflight.
 */

let hardwareArch = process.arch;
try {
	hardwareArch = execSync("uname -m", { encoding: "utf8" }).trim();
} catch {
	// uname unavailable (e.g. non-unix); fall back to process.arch — no advisory.
}

const advisory = archAdvisory({ nodeArch: process.arch, hardwareArch });

if (advisory.message) {
	console.warn(`⚠ arch — ${advisory.message}`);
} else {
	console.log(`✓ toolchain arch OK (${process.arch})`);
}

// Advisory only — never fail the caller.
process.exit(0);
