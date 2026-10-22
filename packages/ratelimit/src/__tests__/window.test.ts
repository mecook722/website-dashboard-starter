import { describe, expect, it } from "vitest";
import { evaluateFixedWindow } from "../window";

const WINDOW = 60_000; // 1 minute

describe("evaluateFixedWindow", () => {
	it("starts a fresh window when there is no prior state", () => {
		const d = evaluateFixedWindow(null, 1_000, 3, WINDOW);
		expect(d.allowed).toBe(true);
		expect(d.nextState).toEqual({ count: 1, windowStartMs: 1_000 });
		expect(d.remaining).toBe(2);
	});

	it("increments within the window while under the limit", () => {
		const d = evaluateFixedWindow({ count: 1, windowStartMs: 1_000 }, 2_000, 3, WINDOW);
		expect(d.allowed).toBe(true);
		expect(d.nextState).toEqual({ count: 2, windowStartMs: 1_000 });
		expect(d.remaining).toBe(1);
	});

	it("rejects at the limit and leaves state unchanged", () => {
		const prev = { count: 3, windowStartMs: 1_000 };
		const d = evaluateFixedWindow(prev, 30_000, 3, WINDOW);
		expect(d.allowed).toBe(false);
		expect(d.remaining).toBe(0);
		expect(d.nextState).toBe(prev);
		// window ends at 61_000; now is 30_000 → ~31s left, rounded up.
		expect(d.retryAfterSeconds).toBe(31);
	});

	it("starts a new window once the previous one has elapsed", () => {
		const d = evaluateFixedWindow({ count: 3, windowStartMs: 1_000 }, 61_001, 3, WINDOW);
		expect(d.allowed).toBe(true);
		expect(d.nextState).toEqual({ count: 1, windowStartMs: 61_001 });
	});

	it("reports at least 1s of retry-after even at the very end of the window", () => {
		const d = evaluateFixedWindow({ count: 1, windowStartMs: 0 }, WINDOW - 1, 1, WINDOW);
		expect(d.allowed).toBe(false);
		expect(d.retryAfterSeconds).toBeGreaterThanOrEqual(1);
	});
});
