# Testing

## Running Tests

```bash
bun run test        # All Vitest unit/integration tests
bun run test:e2e    # Playwright e2e tests (needs running app + database)
```

## Test Structure

### Unit Tests (Vitest)

Each integration package has tests in `src/__tests__/`:

| Package | Tests |
|---|---|
| `@repo/config` | Env parsing: valid passes, missing core throws, optional truly optional |
| `@repo/analytics` | NoopProvider callable without throwing |
| `@repo/flags` | StaticProvider returns correct defaults and overrides |
| `@repo/observability` | ConsoleProvider logs correctly, logger produces structured output |
| `@repo/email` | ConsoleProvider logs email and returns mock ID |
| `@repo/storage` | LocalProvider upload/download/delete cycle |
| `@repo/jobs` | InlineProvider registers and executes handlers |

### E2E Tests (Playwright)

Located in `e2e/`:
- `auth.spec.ts` — Full flow: landing → register → dashboard → logout → login → dashboard
- `unauthenticated.spec.ts` — Dashboard redirects to login without auth
- `admin.spec.ts` — Admin app redirects to login when unauthenticated
- `cms.spec.ts` — Payload `/admin` boots

### Testing with Effect Layers

Swap real implementations for test layers using `Effect.provide()`:

```typescript
const TestAnalytics = Layer.succeed(Analytics, {
  identify: () => Effect.void,
  track: vi.fn(() => Effect.void),
  page: () => Effect.void,
  reset: () => Effect.void,
});

await Effect.runPromise(
  myProgram.pipe(Effect.provide(TestAnalytics))
);
```

## Writing New Tests

1. Create test file in `src/__tests__/` of the relevant package
2. Import the Effect service and a Layer (real or mock)
3. Use `Effect.gen` + `Effect.provide` pattern
4. Run with `bun run test`

## CI Pipeline

`.github/workflows/ci.yml` runs two jobs on every push/PR to main:

**`check`** — Install (Bun) → Generate Prisma client → Type check → Lint (Biome) → Run unit tests → Build. PostgreSQL is provisioned as a GitHub Actions service container.

**`e2e`** — runs in the `mcr.microsoft.com/playwright` container against a Postgres service: applies migrations (`db:migrate:deploy`), runs `bun run test:e2e`, and uploads the Playwright report as an artifact.
