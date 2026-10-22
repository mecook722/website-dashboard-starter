# Think First

Stop, think about the whole problem, and consider alternatives before writing code.

## When to use

Before any non-trivial implementation — especially when you feel the urge to start coding immediately.

## The anti-pattern

The worst failure mode is pattern-matching on the first plausible answer and charging ahead. A one-line change can have ten-line consequences if you don't understand what else touches the same state.

## The process

### 1. Understand the actual request

What does the user actually want, not just what they literally said? If scope is ambiguous, ask a clarifying question. One sentence of clarification is cheaper than an hour of wrong work.

### 2. Read the surrounding code

Before touching a file:
- What else imports from it?
- What else does it import?
- What tests cover it?
- What patterns does the surrounding code follow?

### 3. Consider at least two approaches

For any non-trivial change, identify at least two ways to do it:
- What are the tradeoffs?
- Which respects existing patterns better?
- Which is simpler?
- Which is easier to test?

Write down the tradeoffs. Pick one. This is cheap and saves enormous rework.

### 4. Use tests as a dialogue

If you can't figure out the right behavior by reading the code, write a test that asserts what you *think* should happen and see if the rest of the system agrees.

### 5. Check for ripple effects

- Does this change affect other apps in the monorepo?
- Does this change the contract of a shared package?
- Does this break Core mode (no optional services)?
- Will this require env var changes?

## When stuck

- Back up and ask the user
- Don't brute-force retries
- Don't shrink the problem until the test passes by accident
- A fix that resolves the symptom but leaves the root cause in place will come back

## Output

If this skill changes your approach, briefly note what you considered and why you chose the path you did. This is valuable context for the decision graph.
