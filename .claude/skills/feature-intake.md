---
name: feature-intake
description: Use this skill when a user describes a feature, product change, or build request that is vague, incomplete, or likely to benefit from requirement clarification before implementation. Skip for small, specific changes (e.g., "add a logout button") — use only when the scope is uncertain or affects multiple systems.
---

# Feature Intake Skill

## Purpose

Turn vague or partial feature requests into a buildable, scoped implementation brief before any code is written.

Use it before coding when a request is underspecified, when multiple implementations are plausible, or when the work may affect multiple areas of the system.

## When to use

Use this skill for:

- new features or product capabilities
- UX flows spanning multiple pages or states
- admin or CMS capabilities
- auth, role, or permission changes
- storage or upload flows
- analytics or feature-flagged functionality
- jobs, queues, emails, or side-effect-heavy work
- cross-package or cross-app changes
- anything where the user says something like "we need..." or "let's build..."

## When to skip

Do NOT use this skill for:

- single-file fixes or small tweaks the user described specifically
- bug fixes with clear reproduction steps
- requests where the user gave explicit implementation instructions
- refactoring tasks with a clear target

If in doubt, do a quick 30-second codebase scan. If the change touches 1-2 files and the scope is obvious, skip intake and just build it.

## Core rule

Do not jump straight into implementation if the request is vague.

First:
1. Inspect the codebase
2. Inspect Deciduous for prior decisions and context
3. Identify what is already known
4. Identify what is still missing
5. Ask focused questions only where necessary
6. Summarize the scoped feature
7. Hand off to Plan mode for implementation design

## Workflow

### Step 1: Inspect existing context

Before asking questions:

- Inspect relevant files and patterns in the repo
- Inspect docs (`docs/architecture.md`, `docs/providers.md`, etc.)
- Run `deciduous nodes` and `deciduous show` for prior decisions, goals, or related work
- Check whether the feature or a similar concept already exists

Do not ask the user questions whose answers are already available in the codebase or decision graph.

### Step 2: Identify the unknowns

Determine which of these areas are still unclear:

- User goal and success criteria
- Target users and roles
- UI or flow expectations (pages, states, interactions)
- Data model changes (Prisma schema, CMS collections)
- Permission requirements
- Integration side effects (analytics, email, storage, jobs, flags, observability)
- Environment requirements (new env vars? Core mode compatible?)
- Rollout strategy (feature flag? phased?)
- Non-goals and explicit exclusions

### Step 3: Ask focused clarifying questions

Ask only high-value questions. Aim for 3-7 questions unless the feature is especially broad.

Guidelines:
- Group questions by category
- Prefer concise, concrete wording
- Propose defaults when possible ("I'd suggest X unless you have a reason for Y")
- Prefer multiple-choice over open-ended
- Never ask a huge questionnaire

Use this order:

**1. Outcome**
- What problem is this solving?
- What does success look like?

**2. Users and permissions**
- Who uses this?
- Are roles or permissions involved?

**3. UX**
- What should the user see or do?
- What happens on success, loading, empty state, and failure?

**4. Data**
- Does this read, create, update, or delete data?
- Are Prisma schema or CMS changes required?

**5. Side effects**
- Does this trigger analytics events, feature flags, emails, uploads, jobs, or error tracking?

**6. Environment and delivery**
- Does this need new environment variables?
- Does it need to work in Core mode (without optional services)?
- Should it be behind a feature flag?
- Are there rollout or backward-compatibility concerns?

### Step 4: Summarize scope

Once enough is known, produce a scoped brief:

- What is being built
- Who it is for
- What the main flow is
- What systems and packages are involved
- What is explicitly out of scope
- What assumptions are being made

Do not proceed to implementation until the scope is clear enough to enter Plan mode.

### Step 5: Record in Deciduous

For non-trivial work, capture the intake in the decision graph:

- Add a **goal** node for the feature
- Add **option** nodes if multiple approaches were considered
- Add a **decision** node for the chosen direction
- Link to related existing nodes

Use:
```
deciduous add goal "Feature name" -d "Description"
deciduous add decision "Chosen approach" -d "Why this was selected"
deciduous link <goal-id> <decision-id>
```

### Step 6: Hand off to Plan mode

After intake is complete, transition to implementation:

> "Intake complete. Entering Plan mode to design the implementation."

Use Plan mode to identify files to change, patterns to follow, and produce a concrete implementation plan for user approval.

## Repo-specific guidance

This starter repo has specific architectural rules. During intake, verify the feature respects them:

- **Vendor abstraction**: Any new vendor SDK goes in a `packages/` wrapper, not in `apps/`
- **Effect services**: New integrations should follow the `Context.Tag` + `Layer` pattern (see `docs/adding-a-provider.md`)
- **Core mode compatibility**: The feature should work without optional services unless explicitly scoped otherwise
- **AppConfig**: New env vars must be added to `packages/config/src/env.ts`, `.env.example`, and `.env.template`
- **Typed errors**: New services should use `Data.TaggedError` for their error channel
- **Provider pattern**: Production implementation + fallback implementation
- **No direct vendor imports in apps**: Apps consume `@repo/*` packages only

If the feature requires a new env var, that means updating:
1. `packages/config/src/env.ts` — add to Valibot schema
2. `.env.example` — add placeholder
3. `.env.template` — add secret manager reference
4. `apps/web/src/app/dev/page.tsx` — add to dev status page
5. `docs/secrets.md` — document if sensitive

## Output templates

### If clarification is needed

```
## What I understand
- [bullet points of what's clear from the request + codebase inspection]

## What I found in the codebase
- [relevant existing code, patterns, or Deciduous nodes]

## What is still unclear
- [bullet points of gaps]

## Questions
1. [question] (my suggestion: [default])
2. [question]
3. [question]

## Tentative approach
- [what I'd build if the defaults are accepted]
```

### If scope is clear enough

```
## Feature: [name]

### Summary
[1-2 sentences]

### Users and roles
- [who uses this]

### Main flow
1. [step]
2. [step]
3. [step]

### Systems involved
- [packages, apps, services affected]

### Data changes
- [schema changes, if any]

### Side effects
- [analytics, email, storage, jobs, flags]

### Environment
- [new env vars, Core mode compatibility]

### Acceptance criteria
- [ ] [criterion]
- [ ] [criterion]
- [ ] [criterion]

### Out of scope
- [explicit exclusions]

### Assumptions
- [what we're assuming without confirmation]

### Next step
Entering Plan mode to design implementation.
```

## Success criteria

This skill is successful when:

- The user receives a clear, concise set of questions instead of a vague back-and-forth
- The assistant avoids asking for information that already exists in the codebase or Deciduous
- The resulting scope is implementation-ready
- The clarified requirements are captured in Deciduous
- The handoff to Plan mode is smooth and the plan matches the intake brief
