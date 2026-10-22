import { Effect, Exit, TestClock, TestContext } from "effect";
import { describe, expect, it } from "vitest";
import { MemoryRateLimitLive } from "../memory";
import { RateLimit } from "../service";

function run<A, E>(program: Effect.Effect<A, E, RateLimit>) {
	return Effect.runPromise(
		program.pipe(Effect.provide(MemoryRateLimitLive), Effect.provide(TestContext.TestContext)),
	);
}

describe("MemoryRateLimitLive", () => {
	it("allows up to the limit, then rejects with RateLimitError", async () => {
		const { first, third, fourth } = await run(
			Effect.gen(function* () {
				const rl = yield* RateLimit;
				const cfg = { limit: 3, window: "1 minute" } as const;
				const first = yield* rl.consume("k", cfg);
				yield* rl.consume("k", cfg);
				const third = yield* rl.consume("k", cfg);
				const fourth = yield* Effect.exit(rl.consume("k", cfg));
				return { first, third, fourth };
			}),
		);

		expect(first.remaining).toBe(2);
		expect(third.remaining).toBe(0);
		expect(Exit.isFailure(fourth)).toBe(true);
	});

	it("tracks keys independently", async () => {
		const { a, b } = await run(
			Effect.gen(function* () {
				const rl = yield* RateLimit;
				const cfg = { limit: 1, window: "1 minute" } as const;
				yield* rl.consume("a", cfg);
				const a = yield* Effect.exit(rl.consume("a", cfg)); // over
				const b = yield* Effect.exit(rl.consume("b", cfg)); // different key → allowed
				return { a, b };
			}),
		);

		expect(Exit.isFailure(a)).toBe(true);
		expect(Exit.isSuccess(b)).toBe(true);
	});

	it("resets once the window elapses", async () => {
		const { blocked, after } = await run(
			Effect.gen(function* () {
				const rl = yield* RateLimit;
				const cfg = { limit: 1, window: "1 minute" } as const;
				yield* rl.consume("k", cfg);
				const blocked = yield* Effect.exit(rl.consume("k", cfg));
				yield* TestClock.adjust("61 seconds");
				const after = yield* rl.consume("k", cfg);
				return { blocked, after };
			}),
		);

		expect(Exit.isFailure(blocked)).toBe(true);
		expect(after.remaining).toBe(0);
	});
});
