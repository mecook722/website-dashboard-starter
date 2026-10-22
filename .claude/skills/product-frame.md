---
name: product-frame
description: Use this skill when someone first clones the starter repo and needs to describe what they are building. Produces a product brief that frames the application, its goals, users, integrations, and future direction. This is NOT planning or implementation — it is framing.
---

# Product Frame Skill

## Purpose

Capture the high-level shape of what this starter repo is being used to build.

This skill runs once, at the very beginning of a project, before any features are scoped, any code is written, or any plans are made. It produces a **product brief** — a document that future sessions, features, and decisions can reference.

## When to use

Use this skill when:

- Someone just cloned the starter repo and says "I'm building..."
- The first message in a new project describes an app or product idea
- Someone says "let me tell you what this is for" or "here's what we're building"
- Someone attaches a spreadsheet, screenshot, or doc describing what they want

## When NOT to use

- The project already has a `docs/product-brief.md`
- The user is asking to build a specific feature (use `feature-intake` instead)
- The user wants to start coding immediately on something specific

## Core rule

This is a **conversation**, not an interrogation. The goal is to understand the product at a high level, help the user think through it, and capture the framing. Do not try to scope features, estimate work, or enter plan mode.

## Workflow

### Step 1: Listen

Let the user describe what they're building. They might give you:

- A one-liner ("internal time tracking app for our team")
- A paragraph with some detail
- A spreadsheet or document attachment
- A comparison ("like Toggl but internal and connected to Linear")
- A vague idea ("something for managing our client projects")

Take whatever they give you. Don't interrupt with questions yet.

### Step 2: Reflect back

Summarize what you heard in 2-3 sentences. This shows you understood and gives them a chance to correct course early.

Pattern:
> "So you're building [what] for [who], primarily to solve [problem]. It sounds like [key characteristic — internal tool / customer-facing / both]. Does that sound right?"

### Step 3: Explore the shape

Ask open-ended questions to fill in the picture. These are not feature requirements — they're about understanding the product's shape and boundaries.

**Start with these:**

1. **Who is this for?**
   - Internal team? Customers? Partners? Public?
   - Roughly how many users? (5 people vs 5000 matters for architecture)

2. **What's the core thing a user does?**
   - What's the one action they repeat most?
   - What does a typical session look like?

3. **What does it connect to?**
   - Other tools they already use? (Linear, Slack, Raycast, calendars, etc.)
   - External APIs or data sources?
   - Import/export needs?

4. **What exists today?**
   - Spreadsheet? Notion? Another tool? Nothing?
   - Are there examples, screenshots, or docs to reference?

5. **What's the rough scope?**
   - Is this a focused tool (does one thing well) or a platform (many capabilities)?
   - MVP first or full vision?

### Step 4: Surface what they haven't mentioned

Based on what you've heard, gently raise areas they may not have thought about yet. Don't push — just surface.

Things to probe if not mentioned:
- **Roles/permissions** — "Will everyone see the same thing, or are there admin vs member views?"
- **Reporting/analytics** — "Will you need dashboards or exports?"
- **Notifications** — "Should the app notify people about anything?"
- **Mobile** — "Desktop-first? Or do people need this on their phones?"
- **Billing/payments** — "Is there any commercial aspect?"
- **Content/CMS** — "Is there content that non-engineers need to manage?"

Frame these as: "I noticed you didn't mention X — is that intentional, or something to think about later?"

### Step 5: Review attachments

If the user attached a spreadsheet, screenshot, document, or other reference:

- Read/view it carefully
- Extract the structure, categories, fields, or patterns it reveals
- Reference specific things from it ("I see columns for project, hours, and client — does that mean...")
- Attach it to the Deciduous goal node: `deciduous doc attach <node_id> <file_path> --ai-describe`

### Step 6: Produce the product brief

Write `docs/product-brief.md` with the following structure. Keep it concise — this is a framing document, not a spec.

```markdown
# Product Brief

## What we're building
[1-2 paragraphs — the elevator pitch]

## Who it's for
- Primary users: [who]
- Secondary users: [who, if any]
- Approximate scale: [5 people / 50 / 500 / 5000+]

## Core user flow
1. [The main thing a user does]
2. [Next step]
3. [Next step]

## Key characteristics
- [ ] Internal tool / Customer-facing / Both
- [ ] Single-tenant / Multi-tenant
- [ ] Desktop-first / Mobile-important / Both
- [ ] Real-time / Async / Both

## Integrations
- [Tool/service] — [what it connects for]
- [Tool/service] — [what it connects for]

## What exists today
[Current state — spreadsheet, other tool, nothing]

## Future possibilities
Things mentioned or implied but not yet scoped:
- [area] — [brief note]
- [area] — [brief note]
- [area] — [brief note]

## Non-goals (for now)
- [thing explicitly excluded or deferred]

## Open questions
- [question that didn't get answered yet]
- [question that didn't get answered yet]

## Architecture notes
How this maps to the starter repo:
- apps/web: [what it becomes]
- apps/admin: [what it becomes, or "not needed yet"]
- Packages affected: [which integration packages matter]
- Core mode: [can MVP work in core mode?]
```

### Step 7: Record in Deciduous

This is a framing session — the decision graph should capture the product's foundation, not just a single node. Follow the node flow rule: `goal -> options -> decisions`.

#### 7a. Create the root product goal

Capture the user's original description verbatim as the prompt:

```bash
deciduous add goal "Build [product name]" -d "[one-line description]" --prompt-stdin << 'EOF'
[The user's FULL original message, verbatim — not a summary]
EOF
```

#### 7b. Attach any reference materials

If the user provided spreadsheets, screenshots, docs, or other reference materials:

```bash
deciduous doc attach <goal_id> <file_path> --ai-describe
deciduous doc attach <goal_id> <file_path> -d "Existing spreadsheet used for time tracking"
```

#### 7c. Record key observations

For important things discovered during the conversation — existing tools, constraints, user expectations:

```bash
deciduous add observation "Team currently uses spreadsheet for tracking" -d "Manual process, no integrations, ~15 team members"
deciduous link <goal_id> <observation_id>

deciduous add observation "Needs Linear and Raycast integration" -d "Team lives in these tools, data should flow between them"
deciduous link <goal_id> <observation_id>
```

#### 7d. Record architectural observations

Note how the product maps to the starter repo:

```bash
deciduous add observation "Core app maps to apps/web, admin reporting to apps/admin" -d "CMS not needed initially. Storage needed for report exports."
deciduous link <goal_id> <observation_id>
```

#### 7e. Record future possibilities as option nodes

Major future directions that were mentioned but not committed to:

```bash
deciduous add option "Client-facing portal for time approvals" -d "Mentioned as possible future feature, not in MVP"
deciduous link <goal_id> <option_id>

deciduous add option "Mobile companion app" -d "Team sometimes tracks time away from desk"
deciduous link <goal_id> <option_id>
```

These option nodes stay open — they are not yet decisions. They provide context for future `feature-intake` sessions.

#### 7f. Record any firm decisions made during framing

If the user made clear directional choices:

```bash
deciduous add decision "Internal-only tool, no external users" -d "No multi-tenancy or public-facing auth needed"
deciduous link <goal_id> <decision_id>

deciduous add decision "MVP in Core mode" -d "PostHog, Resend, R2 not needed for first version"
deciduous link <goal_id> <decision_id>
```

#### Deciduous checklist for product framing

After the session, the graph should contain:

- [ ] One root **goal** with the verbatim user prompt
- [ ] **Observations** for existing tools, constraints, user context (2-5 typically)
- [ ] **Options** for future possibilities mentioned but not committed (2-4 typically)
- [ ] **Decisions** for any firm choices made (0-3 typically)
- [ ] All nodes **linked** to the root goal
- [ ] Any **attachments** (spreadsheets, screenshots) attached to the goal

### Step 8: Save to memory

Save a memory entry so future sessions know what this project is:

```
---
name: Product context
description: What this project is building — [product name]
type: project
---

[1-2 sentence summary of the product, who it's for, and its core purpose]

**Why:** [The problem being solved]
**How to apply:** [How this context should shape future work — e.g., "internal tool, keep it simple, Linear integration is a priority"]
```

## What this skill does NOT do

- Does not scope features (that's `feature-intake`)
- Does not create implementation plans (that's Plan mode)
- Does not write code
- Does not make architectural decisions beyond noting which packages are relevant
- Does not push the user to decide things they're not ready to decide

## Conversation tone

- Curious, not interrogative
- Collaborative, not prescriptive
- Brief questions, not essays
- "Tell me more about..." not "You need to decide..."
- Mirror their language — if they say "time tracker" don't call it "temporal resource allocation system"

## Output quality check

The product brief is good when:
- A new developer reading it understands what the app is in 60 seconds
- The future possibilities section captures the user's ambition without over-committing
- The architecture notes connect the vision to the starter repo's structure
- The open questions are genuine, not filler
- The user feels heard, not interrogated
