import * as v from "valibot";

/**
 * Shared pagination request shape: `{ limit, offset }`. This matches the
 * reference backend's real pagination contract — deliberately NOT
 * `page`/`totalPages`, which requires the caller and server to agree on a
 * page size up front and makes "skip N rows" awkward to express. `limit`
 * defaults to 20 (capped at 100) and `offset` defaults to 0 when omitted, so
 * a bare `{}` is a valid, fully-formed request.
 */
export const paginationRequestSchema = v.object({
	limit: v.optional(v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(100)), 20),
	offset: v.optional(v.pipe(v.number(), v.integer(), v.minValue(0)), 0),
});

/** Inferred from {@link paginationRequestSchema} — never hand-write this type. */
export type PaginationRequest = v.InferOutput<typeof paginationRequestSchema>;

/**
 * Shared pagination response shape: `{ total, limit, offset }`. `total` is
 * the full row count for the query (ignoring `limit`/`offset`) so a client
 * can compute whether more pages remain; `limit`/`offset` echo back what was
 * actually applied. Same rationale as {@link paginationRequestSchema} — this
 * mirrors the reference backend rather than introducing a `page`-based shape.
 */
export const paginationResponseSchema = v.object({
	total: v.pipe(v.number(), v.integer(), v.minValue(0)),
	limit: v.pipe(v.number(), v.integer()),
	offset: v.pipe(v.number(), v.integer()),
});

/** Inferred from {@link paginationResponseSchema} — never hand-write this type. */
export type PaginationResponse = v.InferOutput<typeof paginationResponseSchema>;
