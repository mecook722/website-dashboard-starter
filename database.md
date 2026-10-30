# Database

## Setup

PostgreSQL with Prisma. Schema lives in `packages/db/prisma/schema.prisma`.

## Commands

| Command | Description |
|---|---|
| `bun run db:generate` | Generate Prisma client from schema |
| `bun run db:migrate` | Create and apply migrations (dev) |
| `bun run db:migrate:deploy` | Apply migrations (production — non-interactive) |
| `bun run db:push` | Push schema changes without migration files |
| `bun run db:seed` | Seed demo data |
| `bun run db:studio` | Open Prisma Studio GUI |

## Schema

The schema includes Better Auth tables:
- `User` — id, name, email, emailVerified, image, timestamps
- `Session` — token, expiry, IP, user agent, userId
- `Account` — OAuth provider accounts (providerId, tokens, userId)
- `Verification` — email verification tokens

## Adding Domain Models

Add new models to `packages/db/prisma/schema.prisma`, then:
```bash
bun run db:migrate  # Creates a migration file
bun run db:generate # Regenerates the Prisma client
```

## Payload CMS Table Ownership

Payload shares the same PostgreSQL cluster but is **isolated in its own schema**:
- Prisma owns: `User`, `Session`, `Account`, `Verification`, and all domain models in the `public` schema
- Payload owns: every Payload table, created in the dedicated `payload` schema via
  `postgresAdapter({ schemaName: "payload" })` in `apps/cms/src/payload.config.ts`
- Two independent migration systems share one `DATABASE_URL`; they never collide because they
  target different schemas. Prisma's `migrate deploy` only touches `public`; Payload's
  `payload migrate` only touches `payload`.
- Payload's `Users` collection is a **separate editor identity store** from the Better Auth `User`
  table — same word, different schema, no overlap.

## Consuming CMS content from the web app

`apps/web` reads Payload content over HTTP with **graceful degradation** — it never hard-requires
the CMS being deployed. Use `getCmsPage(slug)` from `apps/web/src/lib/cms.ts`:

```typescript
import { getCmsPage } from "@/lib/cms";
import { copy } from "@repo/copy";

const page = await getCmsPage("home"); // null if CMS_URL is unset or the CMS is unreachable
const title = page?.title ?? copy.home.defaultTitle; // fall back to developer-owned UI strings
```

It returns `null` when `CMS_URL` is unset/placeholder or the fetch fails, so the app keeps working
in Core mode. Set `CMS_URL` (e.g. `http://localhost:3002`) to enable it.

**Content vs UI strings:** editor-owned content (e.g. landing copy) lives in Payload's `Pages`
collection; developer-owned UI strings (button labels, validation messages) stay in `packages/copy`.

## Production Migration Flow

Always use `prisma migrate deploy` in production (via `bun run db:migrate:deploy`). Never use `prisma db push` or `prisma migrate dev` in production.
