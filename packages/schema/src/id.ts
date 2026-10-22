import * as v from "valibot";

/**
 * Builds a schema for a branded entity id.
 *
 * IDs in this app are cuids (`@default(cuid())` in the Prisma schema, not a
 * `uuid()` or a specific format), so the runtime check is deliberately loose —
 * "non-empty string" — rather than a regex tied to the cuid format. The value
 * this schema adds is the **brand**: `v.brand(name)` stamps the inferred type
 * with a nominal tag, so two ids that are structurally identical strings are
 * NOT assignable to each other at compile time. That's the gap in the
 * reference backend this package closes — its ids were plain `string`, so a
 * `userId` could be passed anywhere a `projectId` was expected and `tsc` would
 * never notice.
 *
 * Call this once per entity, at module scope, and export both the schema and
 * its inferred type — never hand-write the type separately:
 *
 * ```ts
 * export const userIdSchema = idSchema("User");
 * export type UserId = v.InferOutput<typeof userIdSchema>;
 * ```
 */
export function idSchema<const B extends string>(brand: B) {
	return v.pipe(v.string(), v.nonEmpty(), v.brand(brand));
}
