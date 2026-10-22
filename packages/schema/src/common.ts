import * as v from "valibot";

/**
 * Shared email schema. Every feature that accepts an email address composes
 * this instead of writing its own `v.pipe(v.string(), v.email())` — one
 * definition means validation (and any future tightening, e.g. normalizing
 * case or adding a max length) happens in one place instead of drifting
 * across five feature schemas that each rolled their own.
 */
export const emailSchema = v.pipe(v.string(), v.email());

/** Inferred from {@link emailSchema} — never hand-write this type. */
export type Email = v.InferOutput<typeof emailSchema>;

/**
 * Shared non-empty string schema. The building block for any field that must
 * be present but has no other shape constraint (names, free-text labels,
 * etc.) — compose this rather than repeating `v.pipe(v.string(), v.nonEmpty())`
 * inline at each call site.
 */
export const nonEmptyString = v.pipe(v.string(), v.nonEmpty());

/** Inferred from {@link nonEmptyString} — never hand-write this type. */
export type NonEmptyString = v.InferOutput<typeof nonEmptyString>;
