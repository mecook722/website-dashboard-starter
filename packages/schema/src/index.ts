/**
 * `@repo/schema` — the shared home for reusable Valibot primitives: branded
 * entity ids, common field schemas (email, non-empty string), and the
 * pagination request/response shapes.
 *
 * The convention this package codifies, and that every schema in this repo
 * should follow: **schema → `v.InferOutput` → `XT` type**. Define the runtime
 * shape once with a Valibot schema, then derive its TypeScript type from it
 * (`export type XT = v.InferOutput<typeof xSchema>`). Never hand-write a type
 * that already has a runtime shape — the two will drift.
 *
 * Add shared, cross-feature primitives here. One-off schemas that belong to a
 * single feature stay colocated with that feature instead of landing in this
 * package.
 */
export * from "./id";
export * from "./common";
export * from "./pagination";
