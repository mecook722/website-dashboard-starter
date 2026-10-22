/**
 * Pure fixed-window rate-limit decision. Dependency-free (no clock, no store) so it's trivially
 * unit-tested and shared by every layer (memory + Prisma). This is the whole algorithm; the layers
 * just supply `now` and persist `nextState`.
 */

export interface WindowState {
	readonly count: number;
	readonly windowStartMs: number;
}

export interface WindowDecision {
	readonly allowed: boolean;
	readonly nextState: WindowState;
	readonly remaining: number;
	readonly retryAfterSeconds: number;
}

/**
 * Decide whether a request against a key is allowed under a fixed window.
 *
 * @param prev current stored state for the key, or null if none
 * @param nowMs current time in epoch millis
 * @param limit max requests allowed per window
 * @param windowMs window length in millis
 */
export function evaluateFixedWindow(
	prev: WindowState | null,
	nowMs: number,
	limit: number,
	windowMs: number,
): WindowDecision {
	// No window yet, or the previous window has elapsed → start a fresh window counting this request.
	if (prev === null || nowMs - prev.windowStartMs >= windowMs) {
		return {
			allowed: true,
			nextState: { count: 1, windowStartMs: nowMs },
			remaining: Math.max(0, limit - 1),
			retryAfterSeconds: 0,
		};
	}

	// Within the window and under the limit → increment.
	if (prev.count < limit) {
		const count = prev.count + 1;
		return {
			allowed: true,
			nextState: { count, windowStartMs: prev.windowStartMs },
			remaining: Math.max(0, limit - count),
			retryAfterSeconds: 0,
		};
	}

	// Within the window and at the limit → reject; state is unchanged.
	const retryAfterSeconds = Math.max(1, Math.ceil((prev.windowStartMs + windowMs - nowMs) / 1000));
	return { allowed: false, nextState: prev, remaining: 0, retryAfterSeconds };
}
