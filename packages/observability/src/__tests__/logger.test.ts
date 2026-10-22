import { Effect, Logger } from "effect";
import { describe, expect, it, vi } from "vitest";
import { StructuredLogger, StructuredLoggerLive, logError, logInfo, logWarn } from "../logger";

describe("StructuredLogger", () => {
	it("logs info via Effect.log", async () => {
		const spy = vi.spyOn(console, "log").mockImplementation(() => {});

		const program = Effect.log("hello world");

		await Effect.runPromise(program.pipe(Effect.provide(StructuredLoggerLive)));
		expect(spy).toHaveBeenCalledOnce();
		const output = spy.mock.calls[0][0] as string;
		expect(output).toContain("INFO");
		expect(output).toContain("hello world");
		spy.mockRestore();
	});

	it("logs warning via Effect.logWarning", async () => {
		const spy = vi.spyOn(console, "warn").mockImplementation(() => {});

		const program = Effect.logWarning("careful now");

		await Effect.runPromise(program.pipe(Effect.provide(StructuredLoggerLive)));
		expect(spy).toHaveBeenCalledOnce();
		const output = spy.mock.calls[0][0] as string;
		expect(output).toContain("WARN");
		expect(output).toContain("careful now");
		spy.mockRestore();
	});

	it("logs error via Effect.logError", async () => {
		const spy = vi.spyOn(console, "error").mockImplementation(() => {});

		const program = Effect.logError("something broke");

		await Effect.runPromise(program.pipe(Effect.provide(StructuredLoggerLive)));
		expect(spy).toHaveBeenCalledOnce();
		const output = spy.mock.calls[0][0] as string;
		expect(output).toContain("ERROR");
		expect(output).toContain("something broke");
		spy.mockRestore();
	});

	it("logInfo includes namespace annotation", async () => {
		const spy = vi.spyOn(console, "log").mockImplementation(() => {});

		const program = logInfo("auth", "user signed in", { userId: "123" });

		await Effect.runPromise(program.pipe(Effect.provide(StructuredLoggerLive)));
		expect(spy).toHaveBeenCalledOnce();
		const output = spy.mock.calls[0][0] as string;
		expect(output).toContain("auth");
		expect(output).toContain("user signed in");
		spy.mockRestore();
	});
});
