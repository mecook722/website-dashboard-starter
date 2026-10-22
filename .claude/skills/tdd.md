# Test-Driven Development

Write the test first. Watch it fail. Make it pass. Refactor. Repeat.

## When to use

TDD is the default workflow for:
- New features
- Bug fixes (the first commit should be the failing regression test)
- Behavior changes
- Any code where you're not sure what the right behavior is

## When NOT to use

- Pure config changes
- Documentation
- Exploratory spikes (but write tests before the spike becomes real code)

## The cycle

### 1. Red — Write a failing test

```bash
# Run the specific test to confirm it fails
bun run test -- path/to/feature.test.ts
```

- Test the **behavior**, not the implementation
- Name the test after what the user/caller observes, not what the code does internally
- Include unhappy paths: what happens with bad input, missing data, network failure?
- For Effect services: test through the service interface, provide test layers

### 2. Green — Make it pass

Write the minimum code to make the test pass. No more.

- Don't add error handling for cases you haven't tested yet
- Don't refactor yet
- Don't add features the test doesn't cover

### 3. Refactor — Clean up with confidence

Now that tests are green, refactor freely:
- Extract shared logic
- Improve naming
- Simplify control flow
- Remove duplication

Run tests after each refactor step to confirm nothing broke.

## Testing patterns for this repo

### Effect services
```typescript
// Provide test layers, don't mock internals
const TestLayer = Layer.succeed(MyService, {
  doThing: () => Effect.succeed(testResult),
});

const result = await Effect.runPromise(
  myEffect.pipe(Effect.provide(TestLayer))
);
```

### Valibot schemas
```typescript
// Test validation at boundaries
it("rejects invalid input", () => {
  expect(() => v.parse(MySchema, badInput)).toThrow();
});
```

### API routes
```typescript
// Test the route handler, not the framework
// Provide realistic request shapes
```

## Mocking rules

- Mock at **module boundaries**: network, external services, storage
- Do NOT mock your own internal functions — that's a signal to extract a seam
- For Effect services: use test layers (Layer.succeed, Layer.effect) instead of jest.mock
- If you need a real database for the test, use a real database (Prisma test utils)

## Bug fix workflow

1. Write the failing test that reproduces the bug
2. Commit the test (proves the bug exists)
3. Fix the bug
4. Commit the fix (test now passes)

This creates a permanent regression guard.

## Quality checks

After TDD cycles are complete:
```bash
bun run test          # All tests pass
bun run type-check    # Types clean
bun run check:ci      # Lint clean
```
