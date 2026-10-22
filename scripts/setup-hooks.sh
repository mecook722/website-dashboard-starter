#!/usr/bin/env bash
set -euo pipefail

# ─────────────────────────────────────────────────────────────
# Install git pre-commit hook for code quality checks.
# Run once after cloning: bash scripts/setup-hooks.sh
# ─────────────────────────────────────────────────────────────

HOOKS_DIR="$(git rev-parse --git-dir)/hooks"
HOOK_FILE="${HOOKS_DIR}/pre-commit"

cat > "$HOOK_FILE" << 'HOOK'
#!/usr/bin/env bash
set -euo pipefail

echo "[pre-commit] Running secrets:audit (checking staged files for undeclared env vars)..."
bun run --filter @repo/secrets audit -- --staged || {
  echo ""
  echo "secrets:audit found undeclared env vars."
  echo "Declare them with: bun run secrets:declare <NAME> --scope <shared|web|...>"
  exit 1
}

# If env.ts changed, regenerate manifest files and stage them so they're included in the commit.
if git diff --cached --name-only | grep -q "packages/config/src/env.ts"; then
  echo "[pre-commit] env.ts changed — regenerating manifest files..."
  bun run secrets:generate
  git add .env.example .env.template apps/web/src/app/dev/manifest.data.ts
fi

echo "[pre-commit] Running biome check..."
bunx biome check --no-errors-on-unmatched . || {
  echo ""
  echo "Biome found issues. Run 'bun run check' to fix them."
  exit 1
}

echo "[pre-commit] Running type-check on changed packages..."
# Only type-check packages that have changed files
CHANGED=$(git diff --cached --name-only --diff-filter=ACM)
PACKAGES_TO_CHECK=""

for file in $CHANGED; do
  case "$file" in
    packages/config/*)      PACKAGES_TO_CHECK="$PACKAGES_TO_CHECK @repo/config" ;;
    packages/analytics/*)   PACKAGES_TO_CHECK="$PACKAGES_TO_CHECK @repo/analytics" ;;
    packages/flags/*)       PACKAGES_TO_CHECK="$PACKAGES_TO_CHECK @repo/flags" ;;
    packages/observability/*) PACKAGES_TO_CHECK="$PACKAGES_TO_CHECK @repo/observability" ;;
    packages/email/*)       PACKAGES_TO_CHECK="$PACKAGES_TO_CHECK @repo/email" ;;
    packages/storage/*)     PACKAGES_TO_CHECK="$PACKAGES_TO_CHECK @repo/storage" ;;
    packages/jobs/*)        PACKAGES_TO_CHECK="$PACKAGES_TO_CHECK @repo/jobs" ;;
    packages/auth/*)        PACKAGES_TO_CHECK="$PACKAGES_TO_CHECK @repo/auth" ;;
    packages/ui/*)          PACKAGES_TO_CHECK="$PACKAGES_TO_CHECK @repo/ui" ;;
    packages/db/*)          PACKAGES_TO_CHECK="$PACKAGES_TO_CHECK @repo/db" ;;
    packages/secrets/*)     PACKAGES_TO_CHECK="$PACKAGES_TO_CHECK @repo/secrets" ;;
    packages/railway/*)     PACKAGES_TO_CHECK="$PACKAGES_TO_CHECK @repo/railway" ;;
    apps/web/*)             PACKAGES_TO_CHECK="$PACKAGES_TO_CHECK @repo/web" ;;
    apps/admin/*)           PACKAGES_TO_CHECK="$PACKAGES_TO_CHECK @repo/admin" ;;
    apps/cms/*)             PACKAGES_TO_CHECK="$PACKAGES_TO_CHECK @repo/cms" ;;
    apps/worker/*)          PACKAGES_TO_CHECK="$PACKAGES_TO_CHECK @repo/worker" ;;
  esac
done

# Deduplicate
PACKAGES_TO_CHECK=$(echo "$PACKAGES_TO_CHECK" | tr ' ' '\n' | sort -u | tr '\n' ' ')

if [ -n "$PACKAGES_TO_CHECK" ]; then
  for pkg in $PACKAGES_TO_CHECK; do
    echo "[pre-commit] Type-checking $pkg..."
    bun run --filter "$pkg" type-check 2>&1 || {
      echo ""
      echo "Type-check failed for $pkg. Fix the errors before committing."
      exit 1
    }
  done
fi

echo "[pre-commit] All checks passed."
HOOK

chmod +x "$HOOK_FILE"
echo "Pre-commit hook installed at ${HOOK_FILE}"
echo "It will run secrets:audit + biome check + type-check on changed packages before each commit."
