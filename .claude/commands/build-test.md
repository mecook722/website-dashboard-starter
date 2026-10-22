# Build and Test

Build the project and run the test suite.

## Instructions

1. Run the quality gate:
   ```bash
   bun run type-check && bun run test && bun run check:ci
   ```

2. If any step fails, analyze the failures and explain:
   - Which check failed (types, tests, or lint)
   - What the error is
   - Likely cause of failure
   - Suggested fix

3. If all checks pass, report success and any warnings.

4. If the user specifies a specific test pattern or package, scope the run:
   ```bash
   # Run tests for a specific package
   bun run --filter @repo/analytics test

   # Run a specific test file
   bunx vitest run path/to/file.test.ts
   ```

5. For a full build (not just quality checks):
   ```bash
   bun run build
   ```

$ARGUMENTS
