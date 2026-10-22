import { errors } from "@repo/copy/errors";
import { Observability } from "@repo/observability";
import { Effect } from "effect";
import * as v from "valibot";
import { AppRuntime, type Services } from "./runtime";

/**
 * The single boundary between Effect-based server work and client components.
 *
 * Server actions run an Effect via the app runtime and must return something a
 * client component can safely consume. `ActionResult` is that shape: a
 * discriminated union that is JSON-serializable and never carries internals.
 *
 * Two failure classes are handled differently:
 * - **Expected (tagged) failures** — domain outcomes (`NotFound`, `Forbidden`,
 *   a validation miss). Surfaced to the caller with the error's `_tag` as the
 *   `code`. NOT sent to observability — they are not bugs.
 * - **Defects / unexpected errors** — thrown exceptions, broken invariants.
 *   Captured to observability with `{ action: name }` context, then flattened
 *   to a generic `InternalError` so nothing internal leaks to the client.
 */
export type ActionResult<T> =
	| { ok: true; data: T }
	| { ok: false; error: { code: string; message: string } };

/** A tagged error is any Effect failure carrying a `_tag` discriminant and a `message`. */
type TaggedError = { readonly _tag: string; readonly message: string };

/**
 * A runtime's `runPromise` for effects requiring `R` — `AppRuntime.runPromise`
 * in production, a stub-layer runtime in tests. `R` always includes
 * {@link Observability} so defect capture composes inside the same `runPromise`.
 */
type RunPromise<R> = <T>(effect: Effect.Effect<T, never, R>) => Promise<T>;

/**
 * Wraps an effect so both failure channels resolve to an {@link ActionResult}.
 * Tagged failures map to `{ code: _tag }`; defects are captured then flattened
 * to a generic `InternalError`. The result effect never fails and requires the
 * source effect's services plus `Observability`, so one `runPromise` covers the
 * whole boundary.
 */
const toActionResult = Effect.fn("toActionResult")(function* <A, E extends TaggedError, R>(
	name: string,
	effect: Effect.Effect<A, E, R>,
) {
	return yield* effect.pipe(
		Effect.map((data): ActionResult<A> => ({ ok: true, data })),
		// Expected, typed failures — domain outcomes, not captured.
		Effect.catchAll((error: E) =>
			Effect.succeed<ActionResult<A>>({
				ok: false,
				error: { code: error._tag, message: error.message },
			}),
		),
		// Defects — capture with context, then return generic copy.
		Effect.catchAllDefect((defect) =>
			Effect.gen(function* () {
				const observability = yield* Observability;
				const cause = defect instanceof Error ? defect : new Error(String(defect));
				yield* observability.captureException(cause, { action: name }).pipe(Effect.ignore);
				return {
					ok: false,
					error: { code: "InternalError", message: errors.internal },
				} satisfies ActionResult<A>;
			}),
		),
	);
});

/** Testable core of {@link runAction} — takes the runtime's `runPromise` explicitly. */
export function runActionWith<A, E extends TaggedError, R>(
	runPromise: RunPromise<R | Observability>,
	name: string,
	effect: Effect.Effect<A, E, R>,
): Promise<ActionResult<A>> {
	return runPromise(toActionResult(name, effect));
}

/**
 * Run a server-action effect through the app runtime, returning a client-safe
 * {@link ActionResult}. Use this at every server-action boundary instead of
 * `AppRuntime.runPromise` directly — it is the optimal error-handling path.
 *
 * The effect may require any {@link Services} the app runtime provides
 * (Analytics, Jobs, Email, ...), not just Observability — never build a
 * per-request layer for services the runtime already has.
 */
export function runAction<A, E extends TaggedError, R extends Services>(
	name: string,
	effect: Effect.Effect<A, E, R>,
): Promise<ActionResult<A>> {
	return runActionWith<A, E, Services>(AppRuntime.runPromise, name, effect);
}

/** Testable core of {@link runValidatedAction}. */
export function runValidatedActionWith<Schema extends v.GenericSchema, A, E extends TaggedError, R>(
	runPromise: RunPromise<R | Observability>,
	name: string,
	schema: Schema,
	rawInput: unknown,
	build: (input: v.InferOutput<Schema>) => Effect.Effect<A, E, R>,
): Promise<ActionResult<A>> {
	const parsed = v.safeParse(schema, rawInput);
	if (!parsed.success) {
		// Validation misses are user-correctable input errors, not defects — never captured.
		return Promise.resolve({
			ok: false,
			error: { code: "ValidationError", message: errors.validation },
		});
	}
	return runActionWith(runPromise, name, build(parsed.output));
}

/**
 * Like {@link runAction}, but validates `rawInput` with a Valibot schema first.
 * Validation failures resolve to a `ValidationError` result (never captured);
 * on success the parsed value is handed to `build` to produce the effect. The
 * built effect may require any {@link Services} the app runtime provides.
 */
export function runValidatedAction<
	Schema extends v.GenericSchema,
	A,
	E extends TaggedError,
	R extends Services,
>(
	name: string,
	schema: Schema,
	rawInput: unknown,
	build: (input: v.InferOutput<Schema>) => Effect.Effect<A, E, R>,
): Promise<ActionResult<A>> {
	return runValidatedActionWith<Schema, A, E, Services>(
		AppRuntime.runPromise,
		name,
		schema,
		rawInput,
		build,
	);
}
