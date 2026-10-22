#!/usr/bin/env bash
#
# snapshot-public.sh — rebuild the PUBLIC template repo from this (private) repo's main.
#
# The public template (dpcleitao/ai-starter-kickoff) is a curated, squashed snapshot: no dev
# history, no decision-graph artifacts, no Pages-publishing workflow, and repo URLs pointed at the
# public repo. This script regenerates that snapshot from `main` and force-pushes it as a single
# clean commit — so publishing an update is one command, not a manual dance.
#
# Assumes local `main` is up to date (the snapshot content = whatever `main` points at).
#
# Usage:
#   scripts/snapshot-public.sh            # build, verify, force-push to the public repo
#   scripts/snapshot-public.sh --dry-run  # build + verify only; print the staging dir, no push
#
set -euo pipefail

# ── Config ──────────────────────────────────────────────────────────────────
SOURCE_REF="${SOURCE_REF:-main}"
PUBLIC_REPO="${PUBLIC_REPO:-dpcleitao/ai-starter-kickoff}"
OLD_SLUG="dpcleitao/ai_starter_repo"
NEW_SLUG="dpcleitao/ai-starter-kickoff"
COMMIT_SUBJECT="Initial commit: Next.js monorepo starter template"

# Dev-graph / Pages artifacts + this script — none of these belong in the public template.
STRIP=(
	docs/index.html
	docs/graph-data.json
	docs/git-history.json
	docs/.nojekyll
	.github/workflows/deploy-pages.yml
	.github/workflows/cleanup-decision-graphs.yml
	scripts/snapshot-public.sh
)

# User-facing files where the upstream repo URL should point at the public repo.
# NOT packages/init/src/** — a rename test there asserts the literal upstream URL.
REWRITE_URLS=(
	README.md
	changelog/manifest.json
	changelog/manifest.schema.json
	docs/updating-from-starter.md
	packages/init/templates/product-build/CLAUDE.md
	packages/init/templates/product-build/README.md
)

DRY_RUN=0
[ "${1:-}" = "--dry-run" ] && DRY_RUN=1

# ── Build the snapshot in a temp dir ────────────────────────────────────────
REPO_ROOT="$(git rev-parse --show-toplevel)"
cd "$REPO_ROOT"

SRC_SHA="$(git rev-parse --short "$SOURCE_REF")"
GIT_NAME="$(git config user.name || echo 'Starter Template')"
GIT_EMAIL="$(git config user.email || echo 'noreply@example.com')"

STAGE="$(mktemp -d)"
cleanup() { rm -rf "$STAGE"; }
trap cleanup EXIT

echo "→ Exporting $SOURCE_REF ($SRC_SHA) → staging (tracked files only; no .git/.env/.deciduous/node_modules)"
git archive "$SOURCE_REF" | tar -x -C "$STAGE"

echo "→ Stripping dev-graph + Pages artifacts"
for f in "${STRIP[@]}"; do
	if [ -e "$STAGE/$f" ]; then rm -rf "$STAGE/$f"; echo "    - $f"; fi
done

echo "→ Rewriting upstream URL $OLD_SLUG → $NEW_SLUG (user-facing files)"
for f in "${REWRITE_URLS[@]}"; do
	if [ -f "$STAGE/$f" ]; then
		# Portable in-place edit (macOS + GNU): write to a temp file, then move.
		sed "s#${OLD_SLUG}#${NEW_SLUG}#g" "$STAGE/$f" > "$STAGE/$f.tmp" && mv "$STAGE/$f.tmp" "$STAGE/$f"
		echo "    ✓ $f"
	fi
done

echo "→ Adding 'Use this template' badge to README"
python3 - "$STAGE/README.md" "$NEW_SLUG" <<'PY'
import sys
path, slug = sys.argv[1], sys.argv[2]
s = open(path).read()
placeholder = '<!-- Railway template: build + publish per docs/railway-template.md, then add the per-tier "Deploy on Railway" button(s) here (and optionally a GitHub "Use this template" badge). -->'
badge = (
    f'[![Use this template](https://img.shields.io/badge/Use%20this%20template-2ea44f?logo=github&logoColor=white)]'
    f'(https://github.com/{slug}/generate)\n\n'
    '<!-- Railway template: add the per-tier "Deploy on Railway" button(s) here once published per docs/railway-template.md. -->'
)
if placeholder in s:
    open(path, "w").write(s.replace(placeholder, badge))
    print("    ✓ badge added")
else:
    print("    ! README placeholder not found (already replaced upstream?) — leaving as-is", file=sys.stderr)
PY

# ── Verify the staged tree is clean before we push anything ─────────────────
echo "→ Verifying snapshot"
fail=0
for bad in .env .deciduous docs/graph-data.json docs/git-history.json docs/index.html \
	.github/workflows/deploy-pages.yml .github/workflows/cleanup-decision-graphs.yml scripts/snapshot-public.sh; do
	if [ -e "$STAGE/$bad" ]; then echo "    ✗ artifact still present: $bad"; fail=1; fi
done
if grep -rq "$OLD_SLUG" "$STAGE/README.md" "$STAGE/changelog/manifest.json" 2>/dev/null; then
	echo "    ✗ old upstream URL still present in user-facing files"; fail=1
fi
[ "$fail" = 1 ] && { echo "✗ Verification failed — refusing to push."; exit 1; }
echo "    ✓ no artifacts; URLs rewritten"

# ── Commit as a single clean history ────────────────────────────────────────
cd "$STAGE"
git init -q -b main
git add -A
git -c user.name="$GIT_NAME" -c user.email="$GIT_EMAIL" commit -q \
	-m "$COMMIT_SUBJECT" \
	-m "Curated snapshot of ${OLD_SLUG}@${SRC_SHA}. Regenerate with scripts/snapshot-public.sh."
echo "→ Built 1 commit, $(git ls-files | wc -l | tr -d ' ') files"

if [ "$DRY_RUN" = 1 ]; then
	trap - EXIT # keep the staging dir for inspection
	echo "✓ Dry run — staged at: $STAGE (not pushed)"
	exit 0
fi

# ── Force-push the fresh snapshot ───────────────────────────────────────────
echo "→ Force-pushing to https://github.com/${PUBLIC_REPO} (main)"
git remote add origin "https://github.com/${PUBLIC_REPO}.git"
git push -f origin main
echo "✓ Public template updated: https://github.com/${PUBLIC_REPO} (from ${OLD_SLUG}@${SRC_SHA})"
