# How to Add a New App or Service

This repo supports two kinds of additions:

- **Next.js / TypeScript apps** — participate in Bun workspaces, share `@repo/*` packages
- **Non-JS services** (Python, Go, Rust, etc.) — live in `apps/` with their own build system, deploy independently via Dockerfile

Both types deploy on Railway from their own folder with a `railway.json`.

---

## Path A: Next.js / TypeScript App

For web apps, admin panels, or any React-based UI.

### 1. Create the app directory

```bash
mkdir -p apps/my-app/src/app
```

### 2. Create package.json

```json
{
  "name": "@repo/my-app",
  "version": "0.0.0",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "next dev --port 3003",
    "build": "next build",
    "start": "next start",
    "lint": "biome check src/",
    "type-check": "tsc --noEmit"
  },
  "dependencies": {
    "next": "^16.2.2",
    "react": "^19.0.0",
    "react-dom": "^19.0.0",
    "@repo/ui": "workspace:*",
    "@repo/config": "workspace:*"
  },
  "devDependencies": {
    "@types/react": "^19.0.0",
    "@types/react-dom": "^19.0.0",
    "typescript": "^5.8.0",
    "tailwindcss": "^4.0.0",
    "@tailwindcss/postcss": "^4.0.0"
  }
}
```

### 3. Create tsconfig.json

```json
{
  "extends": "../../tsconfig.json",
  "compilerOptions": {
    "target": "ES2024",
    "lib": ["dom", "dom.iterable", "ES2024"],
    "module": "ESNext",
    "moduleResolution": "bundler",
    "jsx": "preserve",
    "noEmit": true,
    "incremental": true,
    "paths": {
      "@/*": ["./src/*"]
    },
    "plugins": [{ "name": "next" }]
  },
  "include": ["next-env.d.ts", "src/**/*.ts", "src/**/*.tsx", ".next/types/**/*.ts"],
  "exclude": ["node_modules"]
}
```

### 4. Create next.config.ts

```typescript
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@repo/ui", "@repo/config"],
};

export default nextConfig;
```

Add any `@repo/*` packages you use to `transpilePackages`.

### 5. Create postcss.config.mjs

```javascript
const config = {
  plugins: {
    "@tailwindcss/postcss": {},
  },
};

export default config;
```

### 6. Create the root layout

```
apps/my-app/src/app/layout.tsx
apps/my-app/src/app/globals.css
apps/my-app/src/app/page.tsx
```

Copy the pattern from `apps/admin` for a minimal starting point.

### 7. Create globals.css

```css
@import "tailwindcss";
@import "@repo/ui/styles/globals.css";

@source "../../../../packages/ui/src/**/*.{ts,tsx}";
```

### 8. Symlink .env

```bash
ln -sf ../../.env apps/my-app/.env
```

Or the kickoff script handles this automatically.

### 9. Add Railway config

Create `apps/my-app/railway.json`:

```json
{
  "$schema": "https://railway.com/railway.schema.json",
  "build": {
    "builder": "RAILPACK",
    "watchPatterns": ["apps/my-app/**", "packages/**"]
  },
  "deploy": {
    "startCommand": "bun run --filter @repo/my-app start",
    "restartPolicyType": "ON_FAILURE"
  }
}
```

### 10. Install and run

```bash
bun install
bun run dev
```

The new app is picked up automatically by Turborepo.

---

## Path B: Non-JS Service (Python, Go, Rust, etc.)

For ML services, data pipelines, Go APIs, or anything that isn't TypeScript.

### How it fits

```
apps/
  web/              ← Next.js (Bun workspace member)
  admin/            ← Next.js (Bun workspace member)
  ml-service/       ← Python (NOT a workspace member, has its own build)
  api-go/           ← Go (NOT a workspace member, has its own build)
```

Non-JS services:
- Live in `apps/` alongside the JS apps
- Have their own build system (`pyproject.toml`, `go.mod`, `Cargo.toml`, etc.)
- Are **not** Bun workspace members (not listed in root `package.json` workspaces)
- Deploy independently via Dockerfile on Railway
- Connect to the ecosystem via shared database, HTTP APIs, or the jobs queue

### 1. Create the service directory

```bash
mkdir -p apps/ml-service
```

### 2. Set up the language's project files

**Python example:**
```bash
cd apps/ml-service
cat > pyproject.toml << 'EOF'
[project]
name = "ml-service"
version = "0.1.0"
requires-python = ">=3.12"
dependencies = [
    "fastapi>=0.115.0",
    "uvicorn>=0.34.0",
    "psycopg2-binary>=2.9.0",
    "httpx>=0.28.0",
]

[project.optional-dependencies]
dev = ["pytest>=8.0.0", "ruff>=0.8.0"]
EOF
```

**Go example:**
```bash
cd apps/api-go
go mod init github.com/yourorg/starter-repo/apps/api-go
go get github.com/jackc/pgx/v5
go get github.com/go-chi/chi/v5
```

### 3. Create the Dockerfile

Non-JS services use Dockerfile instead of Railpack.

**Python example** (`apps/ml-service/Dockerfile`):
```dockerfile
FROM python:3.12-slim

WORKDIR /app

COPY pyproject.toml .
RUN pip install --no-cache-dir .

COPY . .

EXPOSE 8000

CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
```

**Go example** (`apps/api-go/Dockerfile`):
```dockerfile
FROM golang:1.23 AS builder

WORKDIR /app
COPY go.mod go.sum ./
RUN go mod download

COPY . .
RUN CGO_ENABLED=0 go build -o server .

FROM gcr.io/distroless/static
COPY --from=builder /app/server /server
EXPOSE 8080
CMD ["/server"]
```

### 4. Create the Railway config

Use `DOCKERFILE` builder instead of `RAILPACK`:

**`apps/ml-service/railway.json`:**
```json
{
  "$schema": "https://railway.com/railway.schema.json",
  "build": {
    "builder": "DOCKERFILE",
    "dockerfilePath": "Dockerfile",
    "watchPatterns": ["apps/ml-service/**"]
  },
  "deploy": {
    "healthcheckPath": "/health",
    "restartPolicyType": "ON_FAILURE"
  }
}
```

Note: `watchPatterns` does NOT include `packages/**` since non-JS services don't depend on the TS packages.

### 5. Connect to the ecosystem

Non-JS services can't import `@repo/*` packages. They connect via:

**Shared database:**
```python
# Python — same DATABASE_URL, different driver
import os
import psycopg2

conn = psycopg2.connect(os.environ["DATABASE_URL"])
```

```go
// Go — same DATABASE_URL, different driver
pool, err := pgxpool.New(ctx, os.Getenv("DATABASE_URL"))
```

The Prisma schema in `packages/db` is the source of truth for the database. Non-JS services read/write the same tables but manage their own queries.

**HTTP APIs:**
```python
# Call the web app's API
import httpx

response = httpx.post(f"{os.environ['WEB_APP_URL']}/api/some-endpoint", json=data)
```

**Jobs queue:**
```python
# Enqueue a job via Cloudflare Queue API (same as packages/jobs/src/cloudflare-queue.ts)
import httpx

httpx.post(
    os.environ["CLOUDFLARE_QUEUE_URL"],
    headers={"Authorization": f"Bearer {os.environ['CLOUDFLARE_QUEUE_TOKEN']}"},
    json={"type": "process-data", "data": payload},
)
```

**Shared env vars:**

Non-JS services use the same env vars as the TS apps. On Railway, reference them via `${{Postgres.DATABASE_URL}}` etc. Locally, read the root `.env` or create an app-specific one.

### 6. Add a health check endpoint

```python
# Python (FastAPI)
@app.get("/health")
def health():
    return {"status": "ok"}
```

```go
// Go (chi)
r.Get("/health", func(w http.ResponseWriter, r *http.Request) {
    w.Write([]byte(`{"status":"ok"}`))
})
```

### 7. Exclude from Turborepo

Non-JS services don't participate in Turborepo's task graph. They are NOT listed in the root `package.json` workspaces array, so Turborepo ignores them automatically.

If you want to run the non-JS service alongside the JS apps during `bun run dev`, add a root-level script:

```json
{
  "scripts": {
    "dev:ml": "cd apps/ml-service && uvicorn main:app --reload --port 8000"
  }
}
```

### 8. Testing

Non-JS services use their own test framework:

```bash
# Python
cd apps/ml-service && pytest

# Go
cd apps/api-go && go test ./...
```

These are not part of `bun run test`. Run them separately or add to CI.

---

## Port Convention

| App | Port | Language |
|---|---|---|
| web | 3000 | TypeScript (Next.js) |
| admin | 3001 | TypeScript (Next.js) |
| cms | 3002 | TypeScript (Next.js) |
| worker | — | TypeScript (Bun) |
| Your TS app | 3003+ | TypeScript (Next.js) |
| Your Python service | 8000+ | Python |
| Your Go service | 8080+ | Go |

---

## Integration Patterns

### How non-JS services interact with the ecosystem

```
┌─────────────┐     HTTP API      ┌──────────────┐
│  apps/web   │ ◄───────────────► │ apps/ml-svc  │
│  (Next.js)  │                   │  (Python)    │
└──────┬──────┘                   └──────┬───────┘
       │                                 │
       │         Shared Postgres         │
       └────────────┬────────────────────┘
                    │
              ┌─────▼─────┐
              │ PostgreSQL │
              └─────┬─────┘
                    │
              ┌─────▼──────┐
              │ packages/db │  (Prisma — schema source of truth)
              └────────────┘
```

### Database ownership

- **Prisma** (in `packages/db`) owns the schema and migrations
- Non-JS services **read and write** the same tables using their own drivers
- If a non-JS service needs new tables, add them to the Prisma schema first, run the migration, then query them from the non-JS service
- Never let a non-JS service create tables independently — Prisma is the single source of truth

### When to use a non-JS service

- **ML inference** — Python with PyTorch/TensorFlow/scikit-learn
- **High-performance API** — Go or Rust for throughput-sensitive endpoints
- **Data pipeline** — Python with pandas/polars for ETL
- **Legacy integration** — wrapping an existing service in another language
- **Specialized tooling** — language-specific libraries with no JS equivalent
