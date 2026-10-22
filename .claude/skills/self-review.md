# Self-Review

Adversarially review your own code before presenting it. Get the boring criticism out of the way before someone else has to do it for you.

## When to use

Run this checklist after completing any non-trivial implementation — before asking for review, before committing, before saying "done."

## The review

Ask yourself about every change:

### Correctness
- What happens on the unhappy path? Network slow, flaky, or offline? User navigates away mid-flow? Server returns unexpected shape?
- What are the boundary conditions? Empty list, single item, huge list, null, undefined, 0, negative, unicode?
- What assumptions am I making that aren't encoded in the types or tests?
- If a teammate asked "why not do it the other way," do I have a real answer?

### Simplicity
- Is there a simpler design that handles the same cases with less code?
- Did I introduce an abstraction for something that only happens once?
- Am I over-engineering for hypothetical future requirements?

### Type safety
- Did I introduce any `any`, `as` casts, `!` assertions, or `@ts-ignore`?
- Are system boundary inputs (API responses, user input, storage reads) validated before entering the typed world?
- Would a discriminated union be clearer than optional fields?

### Architecture
- Does this respect package boundaries? Am I importing vendor SDKs directly in app code?
- Does this work in Core mode (no optional services required)?
- Am I following the existing Effect-TS patterns (Context.Tag, Layer, AppConfig)?
- Did I add env vars? If so, did I update all the required files?

### Cleanup
- Did I leave any `console.log`, commented-out code, or stray `TODO` without context?
- Any dead imports or unused variables?
- Any test I disabled or skipped?

### Testing
- Does every behavior change have a test?
- Am I testing behavior or implementation? (If a refactor breaks the test without changing observable behavior, the test is wrong.)
- Did I test the unhappy paths, not just the golden path?

### Scope
- Did I change anything outside what was asked?
- Did I silently expand the task?
- Did I refactor unrelated code while I was in the neighborhood?

## Output

After self-review, report:
- Issues found and fixed
- Remaining concerns or tradeoffs
- Anything the reviewer should pay extra attention to
