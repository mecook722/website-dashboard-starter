import { existsSync, mkdirSync, renameSync } from "node:fs";
import { dirname, join } from "node:path";

/**
 * Doc swap — the template → product pivot performed by `bun run init`.
 *
 * The repo ships two top-level orientation docs aimed at the people *building the
 * template* (`CLAUDE.md`, `README.md` at the root). A team that has run `init` is
 * instead *building a product in* the template, and wants product-oriented versions.
 *
 * So init swaps them: each template-dev doc is archived under
 * `docs/template-development/`, and the product-build source (which ships under
 * `packages/init/templates/product-build/` — a path the rename machinery already
 * ignores, so its `@repo/` placeholders never trip `--verify`) is promoted into the
 * root slot. The promoted docs then flow through the normal rename pass.
 */

/** A single file relocation performed by the doc swap. */
export interface DocMove {
	/** Repo-relative source path. */
	readonly from: string;
	/** Repo-relative destination path. */
	readonly to: string;
	/** `archive` moves the template-dev doc aside; `promote` moves the product-build doc in. */
	readonly kind: "archive" | "promote";
}

/** Where the product-build doc sources ship (ignored by the rename + residual scan). */
const SOURCE_DIR = "packages/init/templates/product-build";
/** Where the template-dev docs are archived on swap. */
const ARCHIVE_DIR = "docs/template-development";
/** The top-level orientation docs that get swapped. */
const SWAP_DOCS = ["CLAUDE.md", "README.md"] as const;

/**
 * Plan the doc swap. For each top-level doc that has a product-build source: archive
 * the current root copy (if present) and promote the source into its place.
 *
 * Idempotent by construction — once a source has been promoted it no longer exists,
 * so it contributes no further moves. An empty plan means there is nothing to swap
 * (already done, or this isn't the template).
 */
export function planDocSwap(repoRoot: string): DocMove[] {
	const moves: DocMove[] = [];
	for (const doc of SWAP_DOCS) {
		const source = `${SOURCE_DIR}/${doc}`;
		if (!existsSync(join(repoRoot, source))) continue;
		if (existsSync(join(repoRoot, doc))) {
			moves.push({ from: doc, to: `${ARCHIVE_DIR}/${doc}`, kind: "archive" });
		}
		moves.push({ from: source, to: doc, kind: "promote" });
	}
	return moves;
}

/**
 * Execute the planned doc swap. All archives run before any promotion so the root
 * slot is free when the product-build doc lands. Returns the executed plan. With
 * `{ dryRun }`, computes the plan and writes nothing.
 */
export function applyDocSwap(
	repoRoot: string,
	opts: { readonly dryRun?: boolean } = {},
): DocMove[] {
	const plan = planDocSwap(repoRoot);
	if (opts.dryRun) return plan;

	const move = (m: DocMove): void => {
		const toAbs = join(repoRoot, m.to);
		mkdirSync(dirname(toAbs), { recursive: true });
		renameSync(join(repoRoot, m.from), toAbs);
	};

	for (const m of plan) if (m.kind === "archive") move(m);
	for (const m of plan) if (m.kind === "promote") move(m);

	return plan;
}
