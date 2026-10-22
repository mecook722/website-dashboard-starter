---
description: Run feature intake — clarify a vague feature request before building
---

The user wants to build something. Before jumping into code, run the feature-intake skill.

Follow these steps:

1. Read the user's request carefully
2. Inspect the codebase for relevant existing code, patterns, and architecture
3. Run `deciduous nodes` to check for related prior decisions
4. Identify what is clear vs what is unclear about the request
5. Ask 3-7 focused clarifying questions (skip anything already answerable from the codebase)
6. Once scope is clear, produce a structured implementation brief
7. Record the goal and decision in Deciduous
8. Hand off to Plan mode for implementation design

See `.claude/skills/feature-intake.md` for the full workflow, question framework, and output templates.

User's request: $ARGUMENTS
