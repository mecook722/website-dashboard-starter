---
description: Bring an existing app into this repo — migrate (preserve) or rebuild (rethink)
---

The user wants to bring an existing application codebase into this starter repo ecosystem. Run the migration-intake skill.

Two modes:
- **Migrate**: Preserve everything. Translate the structure. Same app, better foundation.
- **Rebuild**: Use the old app as reference. Build fresh. Keep what works, drop what doesn't.

Follow these steps:

1. Locate the source: ask for a local path, GitHub URL, or verbal description.
   - Local path: read files directly with absolute paths
   - GitHub: clone to /tmp/migration-source or use gh CLI
   - Verbal: ask structured questions
2. Determine mode: migrate or rebuild? Ask if ambiguous.
3. Scan the existing codebase (or ask structured questions about it)
3. Extract: routes, data models, auth, integrations, env vars, tests, deployment
4. Map each area to the foundation's packages and apps
5. Identify gaps: what's already handled, what's new, what to preserve/drop/rethink
6. Assess risk (migrate: breakage risk. rebuild: scope creep risk)
7. Write `docs/migration-brief.md` or `docs/rebuild-brief.md`
8. Record in Deciduous: goal, source observations, strategy decisions
9. Save context to memory
10. For rebuilds: transition to `/product-frame` to formalize the vision

See `.claude/skills/migration-intake.md` for the full workflow, mapping tables, and both brief templates.

User's request: $ARGUMENTS
