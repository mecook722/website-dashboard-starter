# Type Safety

Modern TypeScript, used seriously. The type system is your ally — if you're fighting it, the type system is usually right.

## Rules

### No `any`. Ever.

If you're reaching for `any`, reach for `unknown` and narrow. If you're reaching for `unknown`, ask whether the type is actually knowable. It usually is.

### Watch for `any`'s friends

`any` is not the only way to lose type safety:
- `as SomeType` casts that skip narrowing
- `// @ts-ignore` / `// @ts-expect-error` without a linked issue
- `Function`, `Object`, `{}` as type annotations
- Untyped `JSON.parse`, untyped `fetch().then(r => r.json())`
- `any[]` hiding inside a generic default

### Prefer discriminated unions

Use discriminated unions for state, not overloaded optional fields:

```typescript
// Good
type State =
  | { status: 'loading' }
  | { status: 'ready'; data: T }
  | { status: 'error'; error: E }

// Bad
type State = {
  loading?: boolean
  data?: T
  error?: E
}
```

### Validate at boundaries

Narrow at system boundaries (API responses, user input, storage reads, env vars). Use Valibot schemas or hand-written guards. The point is that untrusted data is validated before entering the typed world.

```typescript
// At the boundary
const parsed = v.parse(ResponseSchema, apiResponse);
// Now it's typed and safe
```

### General TypeScript discipline

- `type` and `interface` over inline structural types when a shape is reused
- Export types from the module that owns the concept
- Use `as const`, `satisfies`, and template literal types where they clarify intent
- Never use non-null assertions (`!`) to silence the compiler — handle the null or refactor the type
- Prefer `readonly` and immutable data — mutations belong behind a boundary
- `async/await` over raw Promises — handle rejections explicitly, no floating promises
- Named exports — avoid default exports except where a framework demands them
- Early returns over nested conditionals — flat is readable

### Effect-TS specific

- Use `Data.TaggedError` for error types, not plain Error subclasses
- Service interfaces use `Effect.Effect<Result, Error>` return types
- `Effect.tryPromise` for fallible async, `Effect.try` for fallible sync — never bare `Effect.promise`
- Layer types must declare their error channel accurately

## When you find yourself fighting the type system

Stop and model the domain properly. The types are telling you something about your design.
