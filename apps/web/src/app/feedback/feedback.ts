/**
 * ─────────────────────────────────────────────────────────────────────────────
 * THE CANONICAL FEATURE SLICE — copy this pattern for any new feature.
 * ─────────────────────────────────────────────────────────────────────────────
 * This is the reference feature core for the whole repo. Together with the
 * `"use server"` boundary in `./actions.ts` it shows the full vertical:
 * validate the input, persist a row, track a typed analytics event, enqueue a
 * follow-up job, and return a client-safe result — all through the shared
 * boundaries, all Core-mode-safe.
 *
 *   validate  →  `runValidatedAction` (in actions.ts) parses `rawInput` with
 *                the Valibot schema below first; a miss is a `ValidationError`
 *                result (never captured).
 *   persist   →  a Prisma write wrapped in `Effect.tryPromise`, mapped to a
 *                tagged `FeedbackError` (house error style).
 *   track     →  the typed `feedback_submitted` event via the Analytics service
 *                (catalog-checked; Noop fallback in Core mode).
 *   enqueue   →  a `send-feedback-ack` job via the Jobs service. The handler is
 *                registered first so inline (Core) execution has something to
 *                run; on Redis the registration is a no-op and the worker's
 *                `workerHandlers` picks it up.
 *   typed err →  the returned `ActionResult` is a JSON-safe discriminated union;
 *                tagged failures surface a `code`, defects are captured and
 *                flattened to a generic `InternalError` by `runAction`.
 *
 * Why two files? Next.js requires `"use server"` modules to export only async
 * functions, so the error class, schema, and effect builder live here and
 * `actions.ts` exports just the async server action.
 *
 * Core mode: with only DB + auth configured, Analytics degrades to noop, Jobs to
 * inline execution, and the ack email to ConsoleEmailLive — nothing here becomes
 * a hard dependency.
 */

import { Analytics } from "@repo/analytics";
import { prisma } from "@repo/db";
import { Jobs } from "@repo/jobs";
import { RateLimit, type RateLimitError } from "@repo/ratelimit";
import { Data, Effect } from "effect";
import * as v from "valibot";
import { feedbackHandler } from "../../lib/feedback-job";

/** Tagged domain error for a failed feedback persistence (house error style). */
export class FeedbackError extends Data.TaggedError("FeedbackError")<{
	message: string;
}> {}

/** At most 5 submissions per minute per caller (user id, else client IP). */
const FEEDBACK_RATE_LIMIT = { limit: 5, window: "1 minute" } as const;

/** Input schema — the boundary contract for a feedback submission. */
export const feedbackInputSchema = v.object({
	message: v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(2000)),
	// Optional 1–5 rating. The client sends it as a string (form field); coerce
	// an empty string to `undefined` so "no rating" stays optional.
	rating: v.optional(v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(5))),
});

export type FeedbackInput = v.InferOutput<typeof feedbackInputSchema>;

/** The row written to the DB, returned to the caller on success. */
export interface PersistedFeedback {
	readonly id: string;
	readonly email: string | null;
}

/**
 * The service dependencies the effect closes over. Injected so tests can stub
 * the DB boundary and the session without a real database or auth. In
 * production these default to the live Prisma client and Better Auth session.
 */
export interface FeedbackDeps {
	readonly persist: (input: {
		message: string;
		rating: number | null;
		userId: string | null;
	}) => Promise<PersistedFeedback>;
}

export const liveDeps: FeedbackDeps = {
	persist: async ({ message, rating, userId }) => {
		const row = await prisma.feedback.create({
			data: { message, rating, userId },
			select: { id: true, user: { select: { email: true } } },
		});
		return { id: row.id, email: row.user?.email ?? null };
	},
};

/**
 * Testable core: builds the effect for a validated feedback submission. Requires
 * {@link Analytics} and {@link Jobs}; both are provided by `AppRuntime` in
 * production (Noop + Inline in Core mode). Persistence is injected via
 * {@link FeedbackDeps} so tests can stub the DB boundary.
 */
export function buildFeedbackEffect(
	deps: FeedbackDeps,
	input: FeedbackInput,
	userId: string | null,
	rateLimitKey: string,
): Effect.Effect<PersistedFeedback, FeedbackError | RateLimitError, Analytics | Jobs | RateLimit> {
	return Effect.gen(function* () {
		const analytics = yield* Analytics;
		const jobs = yield* Jobs;
		const rateLimit = yield* RateLimit;

		// 0. Rate limit before doing any work. A `RateLimitError` propagates through `runAction`
		//    as a client-safe `{ code: "RateLimitError" }` result — the reusable @repo/ratelimit
		//    standard, applied at the boundary. Reject-based (429 semantics), not throttle-by-delay.
		yield* rateLimit.consume(rateLimitKey, FEEDBACK_RATE_LIMIT);

		// 1. Persist — the mutation point. Map any DB failure to a tagged error.
		const feedback = yield* Effect.tryPromise({
			try: () =>
				deps.persist({
					message: input.message,
					rating: input.rating ?? null,
					userId,
				}),
			catch: (error) =>
				new FeedbackError({
					message: error instanceof Error ? error.message : "Failed to save feedback",
				}),
		});

		// 2. Track the typed event at the mutation point. PII-free: `surface`
		//    identifies where feedback was left; the optional `rating` mirrors the
		//    row. No message body, no email — those are not in the catalog schema.
		yield* analytics.track("feedback_submitted", {
			surface: "web",
			...(input.rating !== undefined ? { rating: input.rating } : {}),
		});

		// 3. Enqueue the acknowledgment email. Register the handler first so inline
		//    (Core) execution has a handler to run; on Redis this is a no-op and the
		//    worker consumer handles it. Skipped when there's no recipient email
		//    (anonymous submission). Best-effort: the row is already persisted, so a
		//    failed enqueue is logged, not surfaced — it must not turn a saved
		//    submission into an error for the user.
		if (feedback.email) {
			const email = feedback.email;
			yield* jobs.registerHandler("send-feedback-ack", feedbackHandler).pipe(Effect.ignore);
			yield* jobs
				.enqueue({ type: "send-feedback-ack", data: { email } })
				.pipe(
					Effect.catchAll((error) =>
						Effect.logWarning(`[feedback] ack enqueue skipped: ${error.message}`),
					),
				);
		}

		return feedback;
	});
}
