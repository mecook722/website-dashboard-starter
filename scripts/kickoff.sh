#!/usr/bin/env bash
set -euo pipefail

# ─────────────────────────────────────────────────────────────
# Kickoff Script — get from clone to running app in one command
#
# Usage:
#   bun run kickoff                          Core mode, manual secrets
#   bun run kickoff --all                    All services, manual secrets
#   bun run kickoff --secrets=doppler        Pull secrets from Doppler
#   bun run kickoff --cloudflare --email     Pick services individually
#   bun run kickoff --env=staging            Target a specific environment
# ─────────────────────────────────────────────────────────────

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"

BOLD='\033[1m'
GREEN='\033[0;32m'
YELLOW='\033[0;33m'
RED='\033[0;31m'
CYAN='\033[0;36m'
NC='\033[0m'

info()    { echo -e "${CYAN}[info]${NC}  $1"; }
success() { echo -e "${GREEN}[ok]${NC}    $1"; }
warn()    { echo -e "${YELLOW}[warn]${NC}  $1"; }
fail()    { echo -e "${RED}[fail]${NC}  $1"; exit 1; }
step()    { echo -e "\n${BOLD}── $1${NC}"; }

# ─── Parse flags ──────────────────────────────────────────

ENABLE_EMAIL=false
ENABLE_CLOUDFLARE=false
ENABLE_MINIO=false
ENABLE_JOBS=false
ENABLE_TUNNEL=false
ENABLE_POSTHOG_NOTE=false
SECRET_PROVIDER="manual"
SECRET_ENV="local"

for arg in "$@"; do
	case "$arg" in
		--all)
			ENABLE_EMAIL=true
			ENABLE_CLOUDFLARE=true
			;;
		--email)            ENABLE_EMAIL=true ;;
		--cloudflare)       ENABLE_CLOUDFLARE=true ;;
		--minio)            ENABLE_MINIO=true ;;
		--jobs)             ENABLE_JOBS=true ;;
		--tunnel)           ENABLE_TUNNEL=true ;;
		--secrets=*)        SECRET_PROVIDER="${arg#*=}" ;;
		--env=*)            SECRET_ENV="${arg#*=}" ;;
		--help|-h)
			echo "Usage: bun run kickoff [OPTIONS]"
			echo ""
			echo "Service flags:"
			echo "  --all              Enable all optional local services"
			echo "  --cloudflare       Wrangler local dev (R2 storage + Queues)"
			echo "  --minio            Local S3-compatible storage (MinIO, API :9000, console :9001)"
			echo "  --jobs             Local Redis for the BullMQ jobs queue (:6379)"
			echo "  --email            Mailpit (SMTP :1025, UI :8025)"
			echo "  --tunnel           Cloudflare Tunnel (shareable URL for :3000)"
			echo ""
			echo "Secret management:"
			echo "  --secrets=manual      Generate local dev secrets (default)"
			echo "  --secrets=doppler     Pull from Doppler via \`doppler\` CLI"
			echo "  --env=ENV            Target environment (default: local)"
			echo "                       Used with secret providers to resolve"
			echo "                       environment-specific secrets"
			echo ""
			echo "Examples:"
			echo "  bun run kickoff                              # Quick local setup"
			echo "  bun run kickoff --all                        # All services, local secrets"
			echo "  bun run kickoff --secrets=doppler --env=staging  # Staging from Doppler"
			echo ""
			echo "Without --cloudflare:"
			echo "  Storage uses local filesystem (./uploads/)"
			echo "  Jobs execute inline (synchronous)"
			exit 0
			;;
	esac
done

export SECRET_ENV

# ─── Apply the systems chosen during `bun run init` ───────
# The init wizard records `enabledSystems` in .initialized; union them into the
# ENABLE_* flags so a selection made at init time activates here without flags.
# Explicit flags above still apply (this only ever turns more on).
if [ -f .initialized ]; then
	INIT_SYSTEMS=$(bun -e 'try{const m=JSON.parse(require("fs").readFileSync(".initialized","utf8"));process.stdout.write((m.enabledSystems||[]).join(" "))}catch{}' 2>/dev/null || true)
	for sys in $INIT_SYSTEMS; do
		case "$sys" in
			email)                          ENABLE_EMAIL=true ;;
			storage)                        ENABLE_MINIO=true ;;
			jobs)                           ENABLE_JOBS=true ;;
			analytics|flags|observability)  ENABLE_POSTHOG_NOTE=true ;;
		esac
	done
fi

NEEDS_DOCKER=false
if [ "$ENABLE_EMAIL" = true ] || [ "$ENABLE_MINIO" = true ] || [ "$ENABLE_JOBS" = true ]; then
	NEEDS_DOCKER=true
fi

# --minio and --cloudflare both configure storage via the R2_* vars. Real R2
# creds win in resolveStorageLayer, so a Wrangler R2 block would shadow MinIO.
if [ "$ENABLE_MINIO" = true ] && [ "$ENABLE_CLOUDFLARE" = true ]; then
	warn "--minio and --cloudflare both configure storage; the Wrangler R2 block takes precedence. Use one."
fi

# ─── Prerequisite checks ───────────────────────────────────

step "Checking prerequisites"

command -v bun >/dev/null 2>&1 || fail "Bun is not installed. Install from https://bun.sh"
success "Bun $(bun --version)"

# Toolchain arch advisory (Rosetta trap) — non-fatal.
bun scripts/doctor.ts || true

command -v node >/dev/null 2>&1 || fail "Node.js is not installed."
NODE_VERSION=$(node --version | sed 's/v//')
success "Node $NODE_VERSION"

DOCKER_AVAILABLE=false
if command -v docker >/dev/null 2>&1; then
	if docker info >/dev/null 2>&1; then
		DOCKER_AVAILABLE=true
		success "Docker is running"
	else
		warn "Docker is installed but not running"
	fi
else
	warn "Docker not found — will check for local PostgreSQL"
fi

if [ "$NEEDS_DOCKER" = true ] && [ "$DOCKER_AVAILABLE" = false ]; then
	fail "Docker is required for --email"
fi

if [ "$ENABLE_CLOUDFLARE" = true ]; then
	if ! command -v wrangler >/dev/null 2>&1; then
		info "Installing Wrangler globally..."
		bun add -g wrangler
	fi
	success "Wrangler $(wrangler --version 2>&1 | head -1)"
fi

if [ "$ENABLE_TUNNEL" = true ]; then
	if ! command -v cloudflared >/dev/null 2>&1; then
		warn "cloudflared not found — install from https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/"
		ENABLE_TUNNEL=false
	else
		success "cloudflared $(cloudflared --version 2>&1 | head -1)"
	fi
fi

# ─── Secret provider check ────────────────────────────────

step "Secret provider: ${SECRET_PROVIDER}"

PROVIDER_SCRIPT="$SCRIPT_DIR/secrets/${SECRET_PROVIDER}.sh"

if [ ! -f "$PROVIDER_SCRIPT" ]; then
	fail "Unknown secret provider: ${SECRET_PROVIDER}\nAvailable: manual, doppler"
fi

# shellcheck source=/dev/null
source "$PROVIDER_SCRIPT"

if [ "$SECRET_PROVIDER" != "manual" ]; then
	if ! check_provider; then
		fail "Secret provider '${SECRET_PROVIDER}' is not ready. See error above."
	fi
	success "${SECRET_PROVIDER} CLI is authenticated"
fi

# Align the secrets-CLI provider marker so `bun run secrets:pull` / `secrets:declare`
# use the same provider chosen here (doppler only; manual uses no marker → env default).
if [ "$SECRET_PROVIDER" = "doppler" ]; then
	printf '%s\n' "$SECRET_PROVIDER" > .secrets-provider
fi
if [ "$SECRET_PROVIDER" = "doppler" ]; then
	info "Doppler topology: scaffold projects with 'bun run doppler:bootstrap', then 'bun run secrets:railway-plan' for the Railway wiring map."
fi

info "Environment: ${SECRET_ENV}"

# ─── PostgreSQL setup ──────────────────────────────────────

# Only set up local Postgres if using manual secrets
# Secret managers provide their own DATABASE_URL
if [ "$SECRET_PROVIDER" = "manual" ]; then
	step "Setting up PostgreSQL"

	PG_DB="starter"
	PG_HOST="localhost"
	# Desired host port: an explicit PG_PORT wins, else default 5432. Track whether the user pinned
	# it, so an occupied *explicit* port fails loudly rather than silently moving to another one.
	if [ -n "${PG_PORT:-}" ]; then PG_PORT_EXPLICIT=1; else PG_PORT_EXPLICIT=0; fi
	PG_PORT="${PG_PORT:-5432}"

	# True when something is already listening on port $1. Pure bash /dev/tcp — no lsof/nc dependency.
	port_in_use() {
		(exec 3<>"/dev/tcp/127.0.0.1/$1") 2>/dev/null && { exec 3>&- 3<&-; return 0; }
		return 1
	}

	# Echo the first free port at or after $1 (scans up to 50); non-zero if none found.
	find_free_port() {
		local candidate="$1"
		for _ in $(seq 1 50); do
			if ! port_in_use "$candidate"; then echo "$candidate"; return 0; fi
			candidate=$((candidate + 1))
		done
		return 1
	}

	# True when our Docker container is up and accepting connections.
	docker_pg_works() {
		docker exec starter-postgres pg_isready -U starter >/dev/null 2>&1
	}

	# True when a native Postgres on $PG_PORT accepts the current user.
	local_pg_works() {
		psql -h "$PG_HOST" -p "$PG_PORT" -U "$(whoami)" -d postgres -c "SELECT 1" >/dev/null 2>&1
	}

	# Start our Docker Postgres on the chosen host port (passed to compose via PG_PORT) and wait.
	start_docker_pg() {
		info "Starting PostgreSQL via Docker Compose on port $PG_PORT..."
		PG_PORT="$PG_PORT" docker compose up -d postgres
		info "Waiting for PostgreSQL to be ready..."
		for _ in $(seq 1 30); do
			if docker_pg_works; then break; fi
			sleep 1
		done
		if docker_pg_works; then
			success "PostgreSQL is ready (Docker, port $PG_PORT)"
		else
			fail "PostgreSQL failed to start within 30 seconds"
		fi
	}

	if docker_pg_works; then
		# Reuse an existing starter-postgres container (idempotent re-runs); discover its host port.
		mapped_port="$(docker port starter-postgres 5432/tcp 2>/dev/null | head -1 | sed 's/.*://')"
		PG_PORT="${mapped_port:-$PG_PORT}"
		success "Reusing Docker PostgreSQL (starter-postgres) on port $PG_PORT"
		DATABASE_URL="postgresql://starter:starter@${PG_HOST}:${PG_PORT}/${PG_DB}"

	elif port_in_use "$PG_PORT"; then
		# Port already taken. If it's a native Postgres we can use, say so explicitly (no silent
		# piggyback). Otherwise move our Docker instance to a free port — unless the user pinned
		# PG_PORT, in which case fail loudly rather than quietly changing their choice.
		if local_pg_works; then
			PG_USER="$(whoami)"
			warn "Using the PostgreSQL already listening on port $PG_PORT (user: $PG_USER)."
			warn "For an isolated Docker instance instead, re-run with a free PG_PORT (e.g. PG_PORT=5433)."

			if ! psql -h "$PG_HOST" -p "$PG_PORT" -U "$PG_USER" -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname='$PG_DB'" | grep -q 1; then
				info "Creating database '$PG_DB'..."
				psql -h "$PG_HOST" -p "$PG_PORT" -U "$PG_USER" -d postgres -c "CREATE DATABASE $PG_DB" >/dev/null
				success "Database '$PG_DB' created"
			else
				success "Database '$PG_DB' already exists"
			fi

			DATABASE_URL="postgresql://${PG_USER}@${PG_HOST}:${PG_PORT}/${PG_DB}"

		elif [ "$DOCKER_AVAILABLE" = true ]; then
			if [ "$PG_PORT_EXPLICIT" = 1 ]; then
				fail "Port $PG_PORT (from PG_PORT) is in use and isn't a PostgreSQL we can reach.\n  Free it, or set PG_PORT to an open port and re-run."
			fi
			free_port="$(find_free_port $((PG_PORT + 1)))" || fail "No free port found near $PG_PORT — free port $PG_PORT and re-run."
			warn "Port $PG_PORT is in use — starting Docker PostgreSQL on free port $free_port instead."
			PG_PORT="$free_port"
			start_docker_pg
			DATABASE_URL="postgresql://starter:starter@${PG_HOST}:${PG_PORT}/${PG_DB}"

		else
			fail "Port $PG_PORT is in use and Docker isn't available.\n  Free the port, or install Docker and re-run."
		fi

	elif [ "$DOCKER_AVAILABLE" = true ]; then
		# Port is free — start our Docker instance there.
		start_docker_pg
		DATABASE_URL="postgresql://starter:starter@${PG_HOST}:${PG_PORT}/${PG_DB}"

	else
		fail "No PostgreSQL available. Either:\n  - Install PostgreSQL locally\n  - Install Docker and re-run this script"
	fi

	# Later `docker compose` calls (mailpit/minio/redis) must see the same PG_PORT so they never
	# try to recreate Postgres on a different host port.
	export PG_PORT

	info "DATABASE_URL=$DATABASE_URL"
else
	# Secret manager provides DATABASE_URL — we still need it for migrations
	DATABASE_URL=""
fi

# ─── Optional Docker services ─────────────────────────────

ENV_EMAIL=""
ENV_CLOUDFLARE=""
ENV_STORAGE=""
ENV_JOBS=""

if [ "$ENABLE_EMAIL" = true ]; then
	step "Starting Mailpit (local email)"
	docker compose --profile email up -d mailpit
	info "Waiting for Mailpit..."
	for i in $(seq 1 20); do
		if curl -s http://localhost:8025/api/v1/info >/dev/null 2>&1; then break; fi
		sleep 1
	done
	success "Mailpit ready — SMTP :1025, UI http://localhost:8025"
	ENV_EMAIL=$(cat <<'ENVBLOCK'

# Email (Mailpit — local SMTP capture)
SMTP_URL=smtp://localhost:1025
EMAIL_FROM=dev@localhost
ENVBLOCK
)
fi

if [ "$ENABLE_CLOUDFLARE" = true ]; then
	step "Configuring Wrangler (local R2 + Queues)"
	success "Wrangler configured — R2 bucket 'starter-bucket' + Queue 'starter-jobs'"
	info "Run 'wrangler dev' separately to start the local Cloudflare runtime"
	ENV_CLOUDFLARE=$(cat <<'ENVBLOCK'

# Storage (Wrangler local R2)
R2_ACCOUNT_ID=local
R2_ACCESS_KEY_ID=wrangler-local
R2_SECRET_ACCESS_KEY=wrangler-local
R2_BUCKET_NAME=starter-bucket
R2_PUBLIC_URL=http://localhost:8787/storage

# Jobs (Wrangler local Queues)
CLOUDFLARE_QUEUE_URL=http://localhost:8787/queue
CLOUDFLARE_QUEUE_TOKEN=wrangler-local
ENVBLOCK
)
fi

if [ "$ENABLE_MINIO" = true ]; then
	step "Starting MinIO (local S3-compatible storage)"
	docker compose --profile storage up -d minio minio-init
	info "Waiting for MinIO..."
	for i in $(seq 1 20); do
		if curl -s http://localhost:9000/minio/health/ready >/dev/null 2>&1; then break; fi
		sleep 1
	done
	success "MinIO ready — API :9000, console http://localhost:9001 (starter / starter-minio-password)"
	ENV_STORAGE=$(cat <<'ENVBLOCK'

# Storage (MinIO — local S3)
S3_ENDPOINT=http://localhost:9000
R2_ACCESS_KEY_ID=starter
R2_SECRET_ACCESS_KEY=starter-minio-password
R2_BUCKET_NAME=starter-bucket
R2_PUBLIC_URL=http://localhost:9000/starter-bucket
ENVBLOCK
)
fi

if [ "$ENABLE_JOBS" = true ]; then
	step "Starting Redis (local BullMQ jobs queue)"
	docker compose --profile jobs up -d redis
	info "Waiting for Redis..."
	for i in $(seq 1 20); do
		if docker exec starter-redis redis-cli ping >/dev/null 2>&1; then break; fi
		sleep 1
	done
	success "Redis ready — :6379. Run the worker with: bun run --filter @repo/worker dev"
	ENV_JOBS=$(cat <<'ENVBLOCK'

# Jobs (Redis — local BullMQ queue)
REDIS_URL=redis://localhost:6379
ENVBLOCK
)
fi

# ─── Create .env ───────────────────────────────────────────

step "Creating .env"

if [ -f .env ]; then
	warn ".env already exists — backing up to .env.backup"
	cp .env .env.backup
fi

if [ "$SECRET_PROVIDER" = "manual" ]; then
	# Generate local secrets
	generate_secrets "$DATABASE_URL" "$ENV_EMAIL" "$ENV_CLOUDFLARE" > .env
	success "Created .env with generated local secrets"
else
	# Resolve from secret manager
	generate_secrets "$DATABASE_URL" "$ENV_EMAIL" "$ENV_CLOUDFLARE" > .env
	success "Created .env from ${SECRET_PROVIDER} (env: ${SECRET_ENV})"

	# Extract DATABASE_URL for migrations
	DATABASE_URL=$(grep -E "^DATABASE_URL=" .env | head -1 | cut -d'=' -f2-) || true
fi

# Storage via MinIO and Jobs via Redis are appended here (not threaded through
# generate_secrets) so they work the same for every secret provider.
if [ -n "$ENV_STORAGE" ]; then
	printf '%s\n' "$ENV_STORAGE" >> .env
fi
if [ -n "$ENV_JOBS" ]; then
	printf '%s\n' "$ENV_JOBS" >> .env
fi

# Record which provider was used (for the dev status page)
echo "" >> .env
echo "# Secret provider used: ${SECRET_PROVIDER} (env: ${SECRET_ENV})" >> .env

# Symlink .env into each app so Next.js can find it
ln -sf ../../.env apps/web/.env
ln -sf ../../.env apps/admin/.env
ln -sf ../../.env apps/cms/.env
success "Symlinked .env into app directories"

# Install git pre-commit hook
if [ -d .git ]; then
	bash scripts/setup-hooks.sh 2>/dev/null
	success "Pre-commit hook installed (biome + type-check)"
fi

# ─── Install dependencies ─────────────────────────────────

step "Installing dependencies"

bun install
success "Dependencies installed"

# ─── Database setup ────────────────────────────────────────

step "Setting up database"

# Export for Prisma
export DATABASE_URL
export BETTER_AUTH_SECRET="${BETTER_AUTH_SECRET:-$(grep -E '^BETTER_AUTH_SECRET=' .env | head -1 | cut -d'=' -f2-)}"
export BETTER_AUTH_URL="${BETTER_AUTH_URL:-$(grep -E '^BETTER_AUTH_URL=' .env | head -1 | cut -d'=' -f2-)}"

if [ -z "$DATABASE_URL" ]; then
	warn "DATABASE_URL is empty — skipping database setup"
	warn "Set DATABASE_URL in your secret manager and re-run"
else
	info "Generating Prisma client..."
	bun run db:generate
	success "Prisma client generated"

	info "Running database migrations..."
	bun run db:migrate --name init 2>/dev/null || bun run db:migrate
	success "Database migrated"

	info "Seeding database..."
	bun run db:seed
	success "Database seeded"
fi

# ─── Validate ──────────────────────────────────────────────

step "Validating setup"

info "Running tests..."
if npx vitest run --reporter=dot 2>&1 | tail -5; then
	success "All tests passing"
else
	warn "Some tests failed — check output above"
fi

# ─── Cloudflare Tunnel ─────────────────────────────────────

TUNNEL_URL=""
TUNNEL_PID=""
if [ "$ENABLE_TUNNEL" = true ]; then
	step "Starting Cloudflare Tunnel"
	TUNNEL_LOG=$(mktemp)
	cloudflared tunnel --url http://localhost:3000 >"$TUNNEL_LOG" 2>&1 &
	TUNNEL_PID=$!
	trap 'kill "$TUNNEL_PID" 2>/dev/null; rm -f "$TUNNEL_LOG"' EXIT INT TERM
	info "Tunnel starting (PID $TUNNEL_PID) — waiting for URL..."
	for i in $(seq 1 15); do
		TUNNEL_URL=$(grep -oE 'https://[a-z0-9-]+\.trycloudflare\.com' "$TUNNEL_LOG" 2>/dev/null | head -1 || true)
		if [ -n "$TUNNEL_URL" ]; then break; fi
		sleep 1
	done
	if [ -n "$TUNNEL_URL" ]; then
		success "Tunnel active: $TUNNEL_URL"
	else
		warn "Tunnel URL not detected after 15s — check $TUNNEL_LOG"
	fi
fi

# ─── Done ──────────────────────────────────────────────────

echo ""
echo -e "${GREEN}${BOLD}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo -e "${GREEN}${BOLD}  Setup complete!${NC}"
echo -e "${GREEN}${BOLD}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo ""
echo -e "  ${BOLD}Secrets:${NC} ${SECRET_PROVIDER} (env: ${SECRET_ENV})"
echo ""
echo -e "  ${BOLD}Start the app:${NC}"
echo -e "    bun run dev"
echo ""
echo -e "  ${BOLD}Then visit:${NC}"
echo -e "    ${CYAN}http://localhost:3000${NC}       App"
echo -e "    ${CYAN}http://localhost:3000/dev${NC}   Dev status page"
echo ""

if [ "$ENABLE_EMAIL" = true ]; then
	echo -e "  ${BOLD}Email (Mailpit):${NC}"
	echo -e "    ${CYAN}http://localhost:8025${NC}       Inbox UI"
	echo ""
fi

if [ "$ENABLE_CLOUDFLARE" = true ]; then
	echo -e "  ${BOLD}Storage + Jobs (Wrangler):${NC}"
	echo -e "    Run ${CYAN}wrangler dev${NC} to start local R2 + Queues"
	echo ""
fi

if [ "$ENABLE_MINIO" = true ]; then
	echo -e "  ${BOLD}Storage (MinIO):${NC}"
	echo -e "    ${CYAN}http://localhost:9001${NC}       Console (starter / starter-minio-password)"
	echo -e "    bucket ${CYAN}starter-bucket${NC} on ${CYAN}http://localhost:9000${NC}"
	echo ""
fi

if [ "$ENABLE_JOBS" = true ]; then
	echo -e "  ${BOLD}Jobs (Redis + BullMQ):${NC}"
	echo -e "    Redis on ${CYAN}localhost:6379${NC}; run the consumer with:"
	echo -e "    ${CYAN}bun run --filter @repo/worker dev${NC}"
	echo ""
fi

if [ "$ENABLE_POSTHOG_NOTE" = true ]; then
	echo -e "  ${BOLD}PostHog (analytics / flags / observability):${NC}"
	echo -e "    No local emulator — these stay on console/noop fallbacks until you set"
	echo -e "    ${CYAN}POSTHOG_KEY${NC} (and ${CYAN}NEXT_PUBLIC_POSTHOG_KEY${NC}) in ${CYAN}.env${NC}. Prepared, not active."
	echo ""
fi



if [ -n "$TUNNEL_URL" ]; then
	echo -e "  ${BOLD}Tunnel (cloudflared):${NC}"
	echo -e "    ${CYAN}${TUNNEL_URL}${NC}"
	echo ""
fi

echo -e "  ${BOLD}Ports:${NC}"
echo -e "    web:    ${CYAN}http://localhost:3000${NC}"
echo -e "    admin:  ${CYAN}http://localhost:3001${NC}"
echo -e "    cms:    ${CYAN}http://localhost:3002${NC}"
echo ""
echo -e "  ${BOLD}Useful commands:${NC}"
echo -e "    bun run test          Run unit tests"
echo -e "    bun run db:studio     Open Prisma Studio"
echo -e "    bun run kickoff -h    Show kickoff options"
echo -e "    deciduous nodes       View decision graph"
echo ""
