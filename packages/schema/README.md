# @repo/schema

The shared home for reusable Valibot primitives: branded entity ids, common
field schemas (email, non-empty string), and the pagination request/response
shapes used across features.

## The rule

**schema → `v.InferOutput` → `XT` type.** Define the runtime shape once as a
Valibot schema, then derive its TypeScript type from that schema. Never
hand-write a type that already has a runtime shape — the two will drift.

## Branded ids

`idSchema(brand)` validates "non-empty string" (ids are cuids, not a specific
format) but stamps the inferred type with `v.brand(brand)`, so a `UserId` is
not assignable to a `ProjectId` even though both are strings at runtime. The
reference backend this repo is modeled on used plain `string` ids and lost
that guarantee — this package restores it.

## Where things go

Add shared, cross-feature primitives here (`./id`, `./common`,
`./pagination`, or the barrel `.`). Keep one-off feature schemas colocated
with the feature instead — this package is for things more than one feature
needs, not a dumping ground for every schema in the app.
