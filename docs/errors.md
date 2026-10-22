# Common Errors and Fixes

## Startup Errors

### `Invalid environment variables`

```
Invalid environment variables: { DATABASE_URL: [ 'Invalid type: Expected string but received undefined' ] }
Error: Invalid environment variables — check logs above
```

**Cause:** Required env var is missing from `.env`.

**Fix:** Check which var failed in the log output, then:
```bash
# If .env doesn't exist yet
bun run kickoff

# If .env exists but is missing vars
cat .env.example  # see what's needed
```

Required vars (app won't start without these):
- `DATABASE_URL` — PostgreSQL connection string (must be a valid URL)
- `BETTER_AUTH_SECRET` — at least 32 characters
- `BETTER_AUTH_URL` — full URL (e.g., `http://localhost:3000`)

### `Environment variable not found: DATABASE_URL` (Prisma)

```
Error: Prisma schema validation - Environment variable not found: DATABASE_URL.
```

**Cause:** Prisma runs in `packages/db/` but `.env` is in the project root.

**Fix:** Ensure the `.env` symlinks exist:
```bash
ln -sf ../../.env apps/web/.env
ln -sf ../../.env apps/admin/.env
ln -sf ../../.env apps/cms/.env
```

Or re-run `bun run kickoff` which creates them automatically.

### `P1010: User was denied access on the database`

**Cause:** The PostgreSQL user in `DATABASE_URL` doesn't have access.

**Fix:** Check which Postgres is running:
```bash
# Local Postgres (uses your system username)
psql -h localhost -U $(whoami) -d postgres -c "SELECT 1"

# Docker Postgres (uses starter/starter)
docker exec starter-postgres pg_isready -U starter
```

Update `DATABASE_URL` in `.env` to match.

### Port 5432 already in use

**Cause:** Another Postgres (or process) already holds port 5432.

**Fix:** `bun run kickoff` handles this automatically — if 5432 is a Postgres you can reach it uses it (and says so); otherwise it starts the Docker Postgres on the next free port and threads that into `DATABASE_URL`. To pin a specific port, set `PG_PORT`:
```bash
PG_PORT=5433 bun run kickoff
```

---

## Type Errors

### `Relative import paths need explicit file extensions`

```
error TS2835: Relative import paths need explicit file extensions in ECMAScript imports
when '--moduleResolution' is 'node16' or 'nodenext'.
```

**Cause:** A package's `tsconfig.json` uses `NodeNext` module resolution.

**Fix:** The root `tsconfig.json` uses `Bundler` resolution. Ensure the package extends it:
```json
{
  "extends": "../../tsconfig.json"
}
```

Don't add `.js` extensions to imports — the bundler handles resolution.

### `Cannot find name 'window'`

**Cause:** A package that references browser APIs doesn't include DOM types.

**Fix:** Add DOM to the package's `tsconfig.json`:
```json
{
  "compilerOptions": {
    "lib": ["ES2024", "DOM"]
  }
}
```

Only do this for packages that genuinely need browser APIs (analytics, flags).

### `Type 'X' does not satisfy the constraint`

**Cause:** A Layer implementation doesn't match the service interface.

**Fix:** Check that every method in the Layer returns the exact `Effect` type declared in the service tag. Common mismatches:
- `Effect<void, never>` (from `Effect.sync`) vs `Effect<void, MyError>` — this is fine (never is assignable to any error type)
- `Effect<T, Error>` vs `Effect<T, never>` — the implementation has an uncaught error. Wrap with `.pipe(Effect.orElseSucceed(...))` or map the error.

---

## Effect Errors

### `FiberFailure` / uncaught defect

```
FiberFailure: Error: ...
```

**Cause:** An `Effect.promise` rejected (not `Effect.tryPromise`), or an unhandled throw inside `Effect.sync`.

**Fix:** Replace `Effect.promise` with `Effect.tryPromise`:
```typescript
// BAD — rejection becomes a defect (kills fiber)
Effect.promise(async () => await fetch(url))

// GOOD — rejection becomes a typed error
Effect.tryPromise({
  try: () => fetch(url),
  catch: (e) => new MyError({ message: "Failed" }),
})
```

### `Service not found: X`

**Cause:** An Effect program uses a service tag that wasn't provided in the Layer.

**Fix:** Check `apps/web/src/lib/runtime.ts` — is the service's `*Live` layer included in `ServicesLayer`?
```typescript
const ServicesLayer = Layer.mergeAll(
  AnalyticsLive,
  // ... is your service here?
);
```

### Layer circular dependency

**Cause:** Two layers depend on each other.

**Fix:** This shouldn't happen in the starter — all integration layers depend only on `AppConfig`. If you added a new service that depends on another service, restructure so both depend on a shared config or combine them.

---

## Build Errors

### `Module not found: Can't resolve '@repo/X'`

**Cause:** A `@repo/*` package isn't listed in the app's `transpilePackages`.

**Fix:** Add it to the app's `next.config.ts`:
```typescript
const nextConfig: NextConfig = {
  transpilePackages: [
    "@repo/ui",
    "@repo/auth",
    // add the missing package
  ],
};
```

### `Module not found: Can't resolve 'vendor-package'`

**Cause:** A vendor SDK is imported directly in an app instead of through a `@repo/*` package.

**Fix:** Never import vendor SDKs in apps. Use the package wrapper:
```typescript
// BAD (in apps/web)
import { Resend } from "resend";

// GOOD (in apps/web)
import { Email } from "@repo/email";
```

### Turbo `Could not resolve workspaces`

**Cause:** Missing `packageManager` field in root `package.json`.

**Fix:** Ensure it's set:
```json
{
  "packageManager": "bun@1.3.3"
}
```

### `A "use server" file can only export async functions`

**Cause:** A module marked `"use server"` exports something that isn't an async function — a
class (e.g. a `Data.TaggedError`), a Valibot schema, a const, or a sync helper. `tsc` does not
catch this; only `next build` does — which is why `bun run build` is part of the pre-commit gate.

**Fix:** Move every non-async export into a sibling module and re-import it. The canonical split
is the feedback slice: `apps/web/src/app/feedback/feedback.ts` holds the tagged error, schema, and
effect builder; `apps/web/src/app/feedback/actions.ts` keeps `"use server"` and exports only the
async `submitFeedback`.

---

## Test Errors

### `Effect.runPromise` rejects unexpectedly

**Cause:** The Effect program failed with an error you didn't expect.

**Debug:** Use `Effect.runPromiseExit` to see the full cause:
```typescript
const exit = await Effect.runPromiseExit(program.pipe(Effect.provide(MyLayer)));
console.log(exit);  // shows Success or Failure with cause
```

### Test passes but shouldn't (path traversal, errors)

**Cause:** `.rejects.toThrow()` without a message matches any error.

**Fix:** Always assert the specific error:
```typescript
await expect(
  Effect.runPromise(program.pipe(Effect.provide(Layer))),
).rejects.toThrow("Path traversal detected");
```

### `Cannot find module @rollup/rollup-darwin-x64` (or similar native binary)

**Cause:** Almost always an **architecture mismatch**, not a missing dependency. On
Apple Silicon, `bun install` fetches the **arm64** native binaries — but if the
command runs under **Rosetta (x64)**, Vite/Vitest (and Next/Playwright) demand the
**x64** binary that was never installed. The usual trigger is wrapping the command
in a secret-manager CLI that is itself x64:

```bash
doppler run -- bun run test   # ✗ drops the whole subtree into Rosetta x64
```

**Fix:** Don't wrap native-module commands (`vitest`, `next`, `playwright`) in
`doppler run` / `op run`. `bun run kickoff` already materializes a real `.env` and
symlinks it into each app, so run them directly:

```bash
bun run test        # ✓ native arm64, uses the materialized .env
bun run doctor      # checks for the Rosetta trap and prints this advisory
```

If you genuinely need the x64 binary, `bun install` it explicitly — but prefer
running natively. `bun run doctor` (also a kickoff preflight) flags the mismatch.

---

## Local Development

### Dev status page returns 404

**Cause:** `DEV_STATUS_ENABLED` is explicitly set to `"false"`, or `NODE_ENV` is not `"development"`.

**Fix:** Either:
- Remove `DEV_STATUS_ENABLED` from `.env` (defaults to enabled in dev)
- Set `DEV_STATUS_ENABLED=true` explicitly

### PostHog not tracking (no errors)

**Cause:** PostHog is a browser-only library. It returns `null` in SSR and silently does nothing.

**This is by design.** PostHog only works in client components. Server-side analytics calls degrade to noop. Check the browser console for PostHog debug output.

### Emails not appearing in Mailpit

**Cause:** The `ConsoleEmailLive` fallback is active (logs to console, doesn't send SMTP).

**Fix:** Run kickoff with the email flag:
```bash
bun run kickoff --email
```

Then check `SMTP_URL` is set in `.env` (to `smtp://localhost:1025` for Mailpit). `SmtpEmailLive` takes precedence over Resend, so mail is captured locally instead of hitting the Resend API.
