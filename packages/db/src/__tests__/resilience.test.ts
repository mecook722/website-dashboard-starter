import { DbError } from "@repo/errors";
import { Cause, Effect, Exit } from "effect";
import { describe, expect, it } from "vitest";
import { toDbError, tryDbOperation } from "../resilience";

describe("toDbError", () => {
	it("marks a known transient Prisma code as retryable", () => {
		const error = toDbError({ code: "P1001" });
		expect(error).toBeInstanceOf(DbError);
		expect(error.code).toBe("P1001");
		expect(error.retryable).toBe(true);
	});

	it("marks a non-transient Prisma code as non-retryable", () => {
		const error = toDbError({ code: "P2002" });
		expect(error.code).toBe("P2002");
		expect(error.retryable).toBe(false);
	});

	it("marks an unrecognized cause as non-retryable", () => {
		const error = toDbError(new Error("boom"));
		expect(error.code).toBeUndefined();
		expect(error.retryable).toBe(false);
	});
});

describe("tryDbOperation", () => {
	it("returns the value on success without retrying", async () => {
		let calls = 0;
		const result = await Effect.runPromise(
			tryDbOperation(async () => {
				calls++;
				return "ok";
			}),
		);

		expect(result).toBe("ok");
		expect(calls).toBe(1);
	});

	it("retries a retryable failure and succeeds once the operation recovers", async () => {
		let calls = 0;
		const result = await Effect.runPromise(
			tryDbOperation(
				async () => {
					calls++;
					if (calls < 3) {
						throw { code: "P1001" };
					}
					return "recovered";
				},
				{ baseDelayMillis: 1, maxRetries: 3 },
			),
		);

		expect(result).toBe("recovered");
		expect(calls).toBe(3);
	});

	it("fails immediately on a non-retryable error, without retrying", async () => {
		let calls = 0;
		const exit = await Effect.runPromiseExit(
			tryDbOperation(
				async () => {
					calls++;
					throw { code: "P2002" };
				},
				{ baseDelayMillis: 1, maxRetries: 3 },
			),
		);

		expect(calls).toBe(1);
		expect(Exit.isFailure(exit)).toBe(true);
		if (Exit.isFailure(exit)) {
			const failure = Cause.failureOption(exit.cause);
			expect(failure._tag).toBe("Some");
			if (failure._tag === "Some") {
				expect(failure.value).toBeInstanceOf(DbError);
				expect(failure.value.retryable).toBe(false);
			}
		}
	});

	it("fails with a DbError when the operation never settles within the timeout", async () => {
		const exit = await Effect.runPromiseExit(
			tryDbOperation(() => new Promise<never>(() => {}), {
				timeoutMillis: 20,
				maxRetries: 0,
			}),
		);

		expect(Exit.isFailure(exit)).toBe(true);
		if (Exit.isFailure(exit)) {
			const failure = Cause.failureOption(exit.cause);
			expect(failure._tag).toBe("Some");
			if (failure._tag === "Some") {
				expect(failure.value).toBeInstanceOf(DbError);
				expect(failure.value.message).toBe("Database operation timed out");
			}
		}
	});
});
