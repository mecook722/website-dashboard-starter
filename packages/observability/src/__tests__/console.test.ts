import { Effect } from "effect";
import { describe, expect, it, vi } from "vitest";
import { ConsoleObservabilityLive } from "../console";
import { Observability } from "../service";

describe("ConsoleObservabilityLive", () => {
	it("captureException logs to console.error", async () => {
		const spy = vi.spyOn(console, "error").mockImplementation(() => {});

		const program = Effect.gen(function* () {
			const obs = yield* Observability;
			yield* obs.captureException(new Error("test error"), { extra: "context" });
		});

		await Effect.runPromise(program.pipe(Effect.provide(ConsoleObservabilityLive)));
		expect(spy).toHaveBeenCalledWith("[observability:console] Exception:", "test error", {
			extra: "context",
		});
		spy.mockRestore();
	});

	it("captureMessage logs at correct level", async () => {
		const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

		const program = Effect.gen(function* () {
			const obs = yield* Observability;
			yield* obs.captureMessage("warning message", "warning");
		});

		await Effect.runPromise(program.pipe(Effect.provide(ConsoleObservabilityLive)));
		expect(warnSpy).toHaveBeenCalledWith("[observability:console] warning:", "warning message");
		warnSpy.mockRestore();
	});

	it("setUser logs user info", async () => {
		const spy = vi.spyOn(console, "log").mockImplementation(() => {});

		const program = Effect.gen(function* () {
			const obs = yield* Observability;
			yield* obs.setUser({ id: "user-1", email: "test@test.com" });
		});

		await Effect.runPromise(program.pipe(Effect.provide(ConsoleObservabilityLive)));
		expect(spy).toHaveBeenCalledWith("[observability:console] Set user:", {
			id: "user-1",
			email: "test@test.com",
		});
		spy.mockRestore();
	});
});
