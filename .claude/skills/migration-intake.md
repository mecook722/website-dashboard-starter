---
name: migration-intake
description: Use this skill when someone wants to bring an existing application codebase into this starter repo ecosystem — either as a migration (preserve everything) or a rebuild (rethink using the old app as reference). Scans the existing app, determines the right approach, and produces a brief.
---

# Migration Intake Skill

## Purpose

Bring an existing application into this starter repo's ecosystem. Two modes:

**Migrate** — Translate the existing app into this architecture. Preserve all working logic, routes, data, and UX. Change how it's organized, not what it does.

**Rebuild** — Use the existing app as reference to build a better version on this foundation. Rethink features, simplify, drop what doesn't work. The old app informs the new one but doesn't constrain it.

## When to use

Use this skill when someone:

- Says "I have an existing app I want to bring into this repo"
- Says "I want to rebuild this app" or "start over based on this"
- Points to another repo or codebase they want to migrate or replace
- Has an app built on a different stack and wants to adopt this foundation
- Wants to consolidate multiple apps into this monorepo

## When NOT to use

- Building a brand new app with no existing reference (use `product-frame` instead)
- Adding a feature to an app already in this repo (use `feature-intake`)
- Just looking at another repo for reference without acting on it

## Step 0: Determine the mode

Before scanning anything, ask (or infer from context):

> "Are you looking to **migrate** this app (preserve everything, translate the structure) or **rebuild** it (use it as reference, rethink from scratch)?"

Signals that suggest **migrate**:
- "Bring this into the monorepo"
- "Move this to the new foundation"
- "Same app, better structure"
- There are active users and data that must be preserved
- The app works fine, it's just not on the right foundation

Signals that suggest **rebuild**:
- "Start over based on this"
- "Rebuild this properly"
- "This is a mess, but the idea is good"
- "Keep the concept, change everything else"
- The app is a prototype or has significant tech debt
- No production users or data to preserve

If ambiguous, ask directly. The mode changes everything about the brief.

### How the modes differ

| Aspect | Migrate | Rebuild |
|---|---|---|
| Source of truth | Existing app's behavior | Product goals informed by old app |
| Features | Preserve all | Cherry-pick what matters |
| Data | Must migrate (users, records) | Optional — can start fresh |
| Auth | Must handle session/password migration | Fresh Better Auth setup |
| Risk focus | Don't break what works | Don't over-scope |
| Output | Migration brief with phases | Product brief + feature roadmap |
| UX | Preserve existing flows | Rethink flows |
| Timeline | Usually longer, more careful | Can be faster but scope-creep risk |

## Core rules

**Migrate mode**: Preserve what works. Translate, don't rewrite. The existing app's behavior is the source of truth.

**Rebuild mode**: Learn from what exists. Build better, not bigger. The existing app is reference, not constraint. Run `/product-frame` with the insights from the scan, then use the migration-intake scan as a technical appendix.

## Workflow

### Step 1: Locate and access the source

The existing app may not be in the current working directory. Ask the user how to access it.

**Supported source locations:**

1. **Local path** — the app is somewhere on the filesystem
   - "It's at `/Users/me/projects/old-app`"
   - "It's in `../other-repo`"
   - Use the Read, Glob, and Grep tools with absolute paths to scan it directly

2. **GitHub/remote repo** — the app is on GitHub or another host
   - "It's at github.com/org/repo"
   - Clone it to a temp directory: `git clone <url> /tmp/migration-source`
   - Or use `gh` CLI to browse: `gh repo view org/repo`, `gh api repos/org/repo/contents/`
   - For private repos the user may need to clone it first: suggest `! git clone <url> /tmp/migration-source`

3. **Verbal description** — the user describes the app without sharing code
   - Use the structured questions below to extract the shape
   - Less ideal but workable for high-level rebuild briefs

4. **Attached files** — screenshots, docs, exports, spreadsheets
   - Read and extract structure from them
   - Attach to the Deciduous goal node

**Ask directly:**
> "Where is the existing codebase? Give me a local path, a GitHub URL, or describe it and I'll ask targeted questions."

Once you have access, scan it. If you can read the code directly, always prefer scanning over asking questions — the code is the source of truth.

#### What to extract from the source

Scan or ask about each of these areas:

**1. App shape**
- Framework (Next.js, Express, Rails, etc.)
- Language (TypeScript, JavaScript, Python, etc.)
- Single app or multiple?
- Rough file count and structure

**2. Routes and pages**
- What pages/routes exist?
- Which are public vs authenticated?
- Any API routes?
- Admin or internal sections?

**3. Data layer**
- Database (Postgres, MySQL, SQLite, MongoDB, etc.)
- ORM (Prisma, Drizzle, TypeORM, Sequelize, raw SQL, etc.)
- Schema — what are the main models/tables?
- Migrations — how are they managed?

**4. Authentication**
- Auth library (NextAuth, Clerk, Auth0, custom, etc.)
- Auth methods (email/password, OAuth, magic link, etc.)
- Session management (JWT, cookies, etc.)
- Roles or permissions?

**5. Integrations**
- Analytics (PostHog, Mixpanel, GA, Segment, etc.)
- Error tracking (Sentry, Bugsnag, etc.)
- Email (SendGrid, Postmark, Resend, etc.)
- File storage (S3, Cloudflare R2, local, etc.)
- Background jobs (BullMQ, Inngest, Cloudflare Queues, etc.)
- Feature flags (LaunchDarkly, PostHog, Statsig, etc.)
- CMS (Sanity, Contentful, Payload, Strapi, etc.)
- Payments (Stripe, etc.)
- Other APIs or third-party services

**6. Environment**
- How many env vars?
- Where are they documented?
- How are secrets managed?

**7. Testing**
- What tests exist?
- What framework (Jest, Vitest, Playwright, Cypress, etc.)
- Approximate coverage

**8. Deployment**
- Where is it deployed (Vercel, Railway, AWS, etc.)
- CI/CD pipeline?
- Docker?

### Step 2: Map to the foundation

For each area extracted, determine how it maps to this repo's architecture:

#### Mapping table

| Source area | Foundation target | Notes |
|---|---|---|
| **Framework** | `apps/web` (Next.js 16) | If source is already Next.js, migration is easier |
| **Data models** | `packages/db` (Prisma) | Schema translation needed if different ORM |
| **Auth** | `packages/auth` (Better Auth) | Auth provider swap — sessions, tokens, tables change |
| **Analytics** | `packages/analytics` (Effect Analytics service) | Wrap existing events in typed service |
| **Error tracking** | `packages/observability` (Effect Observability service) | Swap SDK, same error capture patterns |
| **Email** | `packages/email` (Effect Email service) | Template migration + provider swap |
| **Storage** | `packages/storage` (Effect Storage service) | API compatibility depends on source |
| **Jobs** | `packages/jobs` (Effect Jobs service) | Queue system swap |
| **Feature flags** | `packages/flags` (Effect FeatureFlags service) | Flag key migration |
| **CMS** | `apps/cms` (Payload) | Content model migration |
| **Payments** | New `packages/payments` | Not in starter — needs new Effect service |
| **UI components** | `packages/ui` (shadcn/ui) | Component-by-component mapping |
| **Admin panel** | `apps/admin` | Route/page migration |
| **API routes** | `apps/web/src/app/api/` | Route-by-route migration |
| **Env vars** | `packages/config` (Valibot + AppConfig) | Centralize + validate |
| **Tests** | Vitest + Playwright | Test framework swap, logic preserved |

### Step 3: Identify the gaps

Determine three categories:

**A. Already handled by the foundation**
Things the existing app does ad-hoc that the foundation provides as structured services. These are wins — the migration simplifies the codebase.

Examples:
- "Your app reads `process.env.POSTHOG_KEY` in 14 places → becomes one `AnalyticsLive` layer"
- "Your app has a custom logger → replaced by `ConsoleObservabilityLive`"
- "Your app has 3 different auth checking patterns → unified by `getSession()` + proxy"

**B. Not covered by the foundation**
Things the existing app does that the foundation doesn't have yet. These need new packages or services.

Examples:
- "Your app uses Stripe for payments → need a new `packages/payments` Effect service"
- "Your app has WebSocket connections → need a real-time layer"
- "Your app has a custom notification system → need `packages/notifications`"

**C. Source-specific logic to preserve**
Business logic, domain models, and UX flows that are unique to the app. These move into `apps/web` or domain-specific packages without restructuring.

### Step 4: Risk assessment

**Migrate mode** — assess risk of breakage:

| Area | Risk | Why |
|---|---|---|
| **Auth swap** | HIGH | Users lose sessions, password hashes may be incompatible |
| **Schema migration** | MEDIUM-HIGH | Data integrity, foreign keys, migration scripts |
| **UI migration** | LOW-MEDIUM | Component-by-component, visual regression testable |
| **API routes** | MEDIUM | Request/response contracts must be preserved |
| **Integrations** | LOW | Wrapped behind services, external behavior unchanged |
| **Env vars** | LOW | Renaming, no logic change |

**Rebuild mode** — assess risk of scope creep:

| Area | Risk | Why |
|---|---|---|
| **"While we're at it" features** | HIGH | Rebuilds attract scope creep — stay disciplined |
| **Data import** | MEDIUM | If bringing existing data, same schema concerns apply |
| **Feature parity expectations** | MEDIUM | Users expect everything the old app had, even if you planned to drop features |
| **Third-party contracts** | LOW-MEDIUM | Webhooks, API consumers, integrations that expect specific endpoints |

Call out the top 2-3 highest-risk areas explicitly.

### Step 5: Produce the brief

**For Migrate mode** — write `docs/migration-brief.md`:

```markdown
# Migration Brief

## Mode: Migrate
Preserving existing functionality. Translating to this foundation's architecture.

## Source application
- Name: [name]
- Framework: [framework]
- Language: [language]
- Database: [database]
- Current deployment: [where]
- Active users/data: [yes/no — scale]

## Migration scope
[1-2 paragraphs — what is being migrated and the overall strategy]

## Architecture mapping

| Source | Target | Migration effort | Risk |
|---|---|---|---|
| [source component] | [target package/app] | [low/medium/high] | [low/medium/high] |

## Already handled by the foundation
Things the foundation provides that the source app was doing manually:
- [item] — [what changes]

## New packages needed
Things the source app does that the foundation doesn't cover:
- `packages/[name]` — [what it handles] — [Effect service pattern]

## Business logic to preserve
Domain-specific code that moves as-is:
- [area] — [where it goes]

## High-risk areas
1. [area] — [why it's risky] — [mitigation strategy]
2. [area] — [why it's risky] — [mitigation strategy]

## Data migration
- Schema changes required: [yes/no, details]
- Data transformation needed: [yes/no, details]
- Auth migration strategy: [how to handle existing users/sessions]

## Recommended migration order
1. [first thing] — [why first]
2. [second thing] — [why second]
n. [last thing] — [why last]

## Open questions
- [question]

## Estimated phases
- Phase 1: [what] — [scope]
- Phase 2: [what] — [scope]
- Phase 3: [what] — [scope]
```

**For Rebuild mode** — write `docs/rebuild-brief.md`:

```markdown
# Rebuild Brief

## Mode: Rebuild
Using the existing app as reference. Building fresh on this foundation.

## Source application (reference)
- Name: [name]
- Framework: [framework]
- What it does well: [key strengths to preserve]
- What doesn't work: [pain points driving the rebuild]

## What we're building
[1-2 paragraphs — the rebuilt product vision, informed by but not constrained by the source]

## Features to keep
Things from the source app that carry forward:
- [feature] — [why it matters]
- [feature] — [why it matters]

## Features to drop
Things from the source app we're intentionally leaving behind:
- [feature] — [why we're dropping it]

## Features to rethink
Things that exist in the source but should work differently:
- [feature] — [what changes and why]

## New capabilities
Things the rebuild should have that the source didn't:
- [capability] — [why]

## Architecture mapping
How insights from the source inform the new build:

| Source insight | New implementation | Package |
|---|---|---|
| [what we learned] | [how we'll do it] | [target package/app] |

## Data strategy
- Import existing data: [yes/no]
- If yes: [what data, how to transform]
- User migration: [strategy]

## Scope guard
Explicit boundaries to prevent scope creep:
- MVP includes: [list]
- MVP excludes: [list]
- Phase 2 candidates: [list]

## Open questions
- [question]

## Recommended build order
1. [first thing] — [why first]
2. [second thing] — [why second]
```

After producing a rebuild brief, transition to `/product-frame` to formalize the product vision, then use `/feature-intake` for individual features in the build order.

### Step 6: Record in Deciduous

#### Migrate mode

```bash
# Root goal
deciduous add goal "Migrate [app name] to starter ecosystem" -d "[one-line summary]" --prompt-stdin << 'EOF'
[User's original request, verbatim]
EOF

# Source app observations
deciduous add observation "Source uses NextAuth with JWT sessions" -d "Will need auth migration — Better Auth uses different session model"
deciduous link <goal_id> <observation_id>

deciduous add observation "Source has 23 Prisma models" -d "Schema is complex — migration must be incremental"
deciduous link <goal_id> <observation_id>

# Strategy options
deciduous add option "Big-bang migration — move everything at once" -d "Risky but faster if codebase is small"
deciduous link <goal_id> <option_id>

deciduous add option "Incremental migration — feature by feature" -d "Safer, allows parallel running, but longer"
deciduous link <goal_id> <option_id>

# Chosen strategy
deciduous add decision "Incremental migration, auth first" -d "Auth is highest risk — get it right before touching anything else"
deciduous link <goal_id> <decision_id>

# High-risk observations
deciduous add observation "Auth migration is highest risk — password hashes may be incompatible" -d "Need to check bcrypt vs scrypt compatibility between NextAuth and Better Auth"
deciduous link <goal_id> <observation_id>
```

#### Rebuild mode

```bash
# Root goal
deciduous add goal "Rebuild [app name] on starter ecosystem" -d "[one-line summary]" --prompt-stdin << 'EOF'
[User's original request, verbatim]
EOF

# What we learned from the source
deciduous add observation "Source app's time entry UX is strong — keep it" -d "Users love the quick-entry flow, don't change this"
deciduous link <goal_id> <observation_id>

deciduous add observation "Source app's reporting is weak — rethink" -d "Manual CSV exports, no dashboards, constant complaints"
deciduous link <goal_id> <observation_id>

# Features to keep vs drop
deciduous add decision "Keep time entry flow, drop manual reporting" -d "Build proper dashboards instead of CSV exports"
deciduous link <goal_id> <decision_id>

# Scope guard
deciduous add decision "MVP: time entry + projects + basic dashboard" -d "No integrations, no mobile, no client portal in v1"
deciduous link <goal_id> <decision_id>
```

After a rebuild intake, also run `/product-frame` to formalize the product vision — link the product-frame goal to this rebuild goal.

#### Deciduous checklist

After the session, the graph should contain:

**Migrate mode:**
- [ ] Root **goal** with verbatim user prompt
- [ ] **Observations** about the source app's architecture (3-8)
- [ ] **Options** for migration strategy (2-3)
- [ ] **Decisions** for chosen approach and migration order (1-3)
- [ ] **Observations** for high-risk areas (2-3)
- [ ] All nodes **linked** to the root goal
- [ ] Source repo docs/screenshots **attached** if provided

**Rebuild mode:**
- [ ] Root **goal** with verbatim user prompt
- [ ] **Observations** about source strengths and weaknesses (3-6)
- [ ] **Decisions** for what to keep, drop, and rethink (2-4)
- [ ] **Decision** for MVP scope guard
- [ ] All nodes **linked** to the root goal
- [ ] Source repo docs/screenshots **attached** if provided

### Step 7: Save to memory

**Migrate mode:**
```
---
name: Migration context
description: Migrating [app name] from [source stack] into this starter ecosystem
type: project
---

Migrating [app name] from [source framework/stack]. Mode: migrate (preserve everything). Key risks: [top 2-3]. Strategy: [incremental/big-bang]. [Critical context about the source app].

**Why:** [Motivation for the migration]
**How to apply:** [How this shapes future work — e.g., "auth migration is phase 1, do not touch data layer until auth is verified"]
```

**Rebuild mode:**
```
---
name: Rebuild context
description: Rebuilding [app name] on this starter ecosystem, using old app as reference
type: project
---

Rebuilding [app name] from [source framework/stack]. Mode: rebuild (fresh start, old app as reference). Keeping: [key features]. Dropping: [what's excluded]. MVP scope: [boundaries].

**Why:** [Motivation for the rebuild]
**How to apply:** [How this shapes future work — e.g., "old app's time entry UX is the gold standard, don't deviate from it"]
```

## What this skill does NOT do

- Does not write migration or rebuild code (that comes after the brief is approved)
- Does not make irreversible decisions
- Does not touch the source repo
- Does not assume the migration/rebuild should happen (it might surface reasons to reconsider)
- Does not rush past auth or data migration risk
- Does not let rebuilds become unbounded wishlists

## Conversation tone

- Methodical, not rushed
- Honest about risk — don't downplay auth or data migration complexity
- Respect the existing codebase — it works (or worked), we're learning from it
- For migrations: "don't break X" is the user's core concern
- For rebuilds: "don't over-scope" is the user's hidden risk

## Common migration patterns

### Auth migration (highest risk)
- Better Auth uses different session/token model than most auth libraries
- Password hashes may need re-hashing or compatibility layer
- Existing user table needs column mapping
- **Safest approach**: dual-auth period where both systems work, then cutover

### Schema migration
- Export existing Prisma schema (or reverse-engineer from source ORM)
- Map to `packages/db/prisma/schema.prisma`
- Write migration scripts for data transformation
- **Never** migrate and transform in the same step

### Integration migration
- Each vendor swap is isolated behind an Effect service
- Old: direct SDK calls scattered through app → New: single Effect Layer
- Migrate one integration at a time, verify, then next

### UI migration
- Map existing components to shadcn/ui equivalents
- Custom components go in `apps/web/src/components/`
- Shared components go in `packages/ui/src/components/`
- Visual regression testing recommended

## Red flags to surface

If you discover any of these during the scan, call them out immediately:

- **No tests in the source app** — migration has no safety net
- **Direct database manipulation** (raw SQL without ORM) — hard to migrate safely
- **Auth tokens stored in localStorage** — security concern to address during migration
- **Secrets hardcoded in source code** — must be extracted before migration
- **No clear data model** — need to reverse-engineer before mapping to Prisma
- **Heavy vendor lock-in** — e.g., Vercel-specific features that don't port to Railway
