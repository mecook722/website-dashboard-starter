import * as v from "valibot";

/**
 * Typed analytics event catalog — the single source of truth for every
 * server-side / service-layer event this app emits. It mirrors the job registry
 * (`packages/jobs/src/registry.ts`): a Valibot schema per event, referenced at
 * both ends so the caller and the vendor layer agree on the payload shape, and
 * validated at the boundary before anything is sent.
 *
 * This catalog is a forcing function. `Analytics.track` is typed against it, so
 * you cannot emit an event that isn't declared here — the event name and every
 * property key are checked at compile time, and the payload is re-validated at
 * runtime before it reaches PostHog.
 *
 * ---------------------------------------------------------------------------
 * HOW TO ADD AN EVENT
 * ---------------------------------------------------------------------------
 * 1. Add one entry to `eventSchemas` below: an `object_verb` name mapped to a
 *    Valibot object schema describing its properties. Nothing else — the
 *    `EventName` union and `EventProperties<E>` lookup derive from this map, so
 *    the whole codebase sees the new event the moment you save.
 * 2. Emit it: `yield* analytics.track("your_event", { ...typed props })`.
 *
 * NAMING CONVENTION — `object_verb`, snake_case (PostHog convention):
 *   - `object` is the noun the event is about: `user`, `feedback`, `invoice`.
 *   - `verb` is the past-tense action: `signed_up`, `submitted`, `paid`.
 *   - Good: `user_signed_up`, `feedback_submitted`, `invoice_paid`.
 *   - Avoid: `signup`, `SubmitFeedback`, `click-button`, `track_event`.
 *
 * PAYLOAD RULES:
 *   - Property keys are `snake_case` too (`plan_tier`, not `planTier`).
 *   - Prefer flat primitives (string / number / boolean). Avoid nested objects
 *     and arrays — they're awkward to query and break funnel/property filters.
 *   - No PII beyond what the schema explicitly lists. Don't smuggle emails,
 *     names, IP addresses, or tokens into a free-form property. If a new event
 *     genuinely needs an identifier, model it as a stable id, not raw PII, and
 *     spell it out in the schema so the catalog stays the audit trail.
 *   - Keep payloads small and stable. Adding a property is cheap; renaming one
 *     splits your historical data, so name it right the first time.
 *
 * The events below are seeded as worked examples of the convention. They are
 * NOT wired into the app — treat them as templates to copy, and delete them
 * once you've declared your own.
 */
export const eventSchemas = {
	/** A new account finished sign-up. */
	user_signed_up: v.object({
		/** How the account was created — keep this a small, stable set. */
		method: v.picklist(["email", "google", "github"]),
		/** Plan the account started on. */
		plan_tier: v.picklist(["free", "pro", "enterprise"]),
	}),
	/** A user submitted in-app feedback. */
	feedback_submitted: v.object({
		/** Where in the product the feedback was left. */
		surface: v.string(),
		/** Optional 1–5 satisfaction rating, when the surface collects one. */
		rating: v.optional(v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(5))),
	}),
} as const;

export type EventName = keyof typeof eventSchemas;
export type EventProperties<E extends EventName> = v.InferOutput<(typeof eventSchemas)[E]>;

export function isEventName(name: string): name is EventName {
	return Object.hasOwn(eventSchemas, name);
}

/**
 * Validate an event's properties against its registered schema. Throws on an
 * unknown event name or a payload that does not match — the vendor layer lets
 * that surface so a bad event fails loudly in dev instead of shipping malformed
 * data to PostHog.
 */
export function parseEventProperties(event: string, properties: unknown): Record<string, unknown> {
	if (!isEventName(event)) {
		throw new Error(`Unknown analytics event "${event}"`);
	}
	return v.parse(eventSchemas[event], properties);
}
