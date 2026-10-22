#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────
# Secret Provider: Manual
# Generates safe local development values. No secret manager needed.
# ─────────────────────────────────────────────────────────────

set -euo pipefail

generate_secrets() {
	local database_url="$1"
	local env_email="$2"
	local env_cloudflare="$3"

	local auth_secret
	auth_secret=$(openssl rand -base64 48 | tr -dc 'a-zA-Z0-9' | head -c 64)
	local auth_url="http://localhost:3000"

	cat << EOF
# ============================================
# CORE (required) — generated locally
# ============================================

DATABASE_URL=${database_url}
BETTER_AUTH_SECRET=${auth_secret}
BETTER_AUTH_URL=${auth_url}

# ============================================
# NEXT.JS PUBLIC
# ============================================

NEXT_PUBLIC_BETTER_AUTH_URL=${auth_url}

# ============================================
# INTEGRATED (set by kickoff flags)
# ============================================
${env_email}
${env_cloudflare}

# ============================================
# ANALYTICS + OBSERVABILITY (PostHog — add key to enable)
# ============================================

# POSTHOG_KEY=
# POSTHOG_HOST=https://us.i.posthog.com
# NEXT_PUBLIC_POSTHOG_KEY=
# NEXT_PUBLIC_POSTHOG_HOST=https://us.i.posthog.com
EOF
}
