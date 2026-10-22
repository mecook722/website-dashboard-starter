#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────
# Secret Provider: Doppler
# Resolves secrets via the `doppler` CLI.
# Requires: Doppler CLI installed and configured for the project.
# Docs: https://docs.doppler.com/docs/cli
# ─────────────────────────────────────────────────────────────

set -euo pipefail

check_provider() {
	if ! command -v doppler >/dev/null 2>&1; then
		echo "ERROR: Doppler CLI is not installed."
		echo "Install: https://docs.doppler.com/docs/install-cli"
		return 1
	fi

	# Check if configured
	if ! doppler configs >/dev/null 2>&1; then
		echo "ERROR: Doppler is not configured for this project."
		echo "Run: doppler setup"
		return 1
	fi

	return 0
}

generate_secrets() {
	local database_url="$1"
	local env_email="$2"
	local env_cloudflare="$3"
	local environment="${SECRET_ENV:-dev}"

	echo "# Resolving secrets from Doppler (config: ${environment})..." >&2

	# Doppler downloads all secrets for the configured project/config
	# We filter to only the keys we care about
	local doppler_env
	doppler_env=$(doppler secrets download --config "$environment" --no-file --format env 2>/dev/null) || {
		echo "ERROR: Failed to fetch secrets from Doppler." >&2
		echo "Make sure 'doppler setup' has been run for this project." >&2
		return 1
	}

	# Output the Doppler-resolved env with comments
	cat << HEADER
# ============================================
# Resolved from Doppler (config: ${environment})
# ============================================

HEADER

	echo "$doppler_env"

	echo "" >&2
	echo "  Resolved $(echo "$doppler_env" | grep -c '=' || echo 0) variables from Doppler" >&2
}
