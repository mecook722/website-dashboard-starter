import { Effect } from "effect";
import { describe, expect, it, vi } from "vitest";
import { ConsoleEmailLive } from "../console";
import { Email } from "../service";

describe("ConsoleEmailLive", () => {
	it("logs email and returns an id", async () => {
		const spy = vi.spyOn(console, "log").mockImplementation(() => {});

		const program = Effect.gen(function* () {
			const email = yield* Email;
			return yield* email.send({
				to: "user@example.com",
				subject: "Test Email",
				html: "<p>Hello</p>",
			});
		});

		const result = await Effect.runPromise(program.pipe(Effect.provide(ConsoleEmailLive)));
		expect(result.id).toMatch(/^console-[a-f0-9]+$/);
		expect(spy).toHaveBeenCalled();
		spy.mockRestore();
	});

	it("handles array of recipients", async () => {
		const spy = vi.spyOn(console, "log").mockImplementation(() => {});

		const program = Effect.gen(function* () {
			const email = yield* Email;
			return yield* email.send({
				to: ["a@test.com", "b@test.com"],
				subject: "Multi-recipient",
			});
		});

		const result = await Effect.runPromise(program.pipe(Effect.provide(ConsoleEmailLive)));
		expect(result.id).toBeDefined();
		spy.mockRestore();
	});
});
