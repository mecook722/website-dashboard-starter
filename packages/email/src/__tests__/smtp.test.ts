import { render } from "@react-email/render";
import { parseEnv } from "@repo/config";
import { Effect } from "effect";
import type React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { resolveEmailLayer } from "../index";
import { Email, type SendEmailOptions } from "../service";
import { SmtpEmailLive } from "../smtp";

const { sendMail, close, createTransport } = vi.hoisted(() => {
	const sendMail = vi.fn();
	const close = vi.fn();
	return { sendMail, close, createTransport: vi.fn(() => ({ sendMail, close })) };
});

vi.mock("nodemailer", () => ({ default: { createTransport } }));
vi.mock("@react-email/render", () => ({ render: vi.fn(async () => "<rendered/>") }));
// Mock Resend so the precedence test stays hermetic — if SMTP precedence ever
// regressed, this would be called instead of nodemailer and the assertions fail
// without making a real network request.
vi.mock("resend", () => ({
	Resend: vi.fn(() => ({
		emails: { send: vi.fn(async () => ({ data: { id: "resend-id" }, error: null })) },
	})),
}));

const rawCore = {
	DATABASE_URL: "postgresql://user:pass@localhost:5432/test",
	BETTER_AUTH_SECRET: "a-very-long-secret-that-is-at-least-32-characters",
	BETTER_AUTH_URL: "http://localhost:3000",
};

afterEach(() => {
	vi.clearAllMocks();
});

function sendVia(layer: ReturnType<typeof SmtpEmailLive>, options: SendEmailOptions) {
	const program = Effect.gen(function* () {
		const email = yield* Email;
		return yield* email.send(options);
	});
	return Effect.runPromise(Effect.scoped(program.pipe(Effect.provide(layer))));
}

describe("SmtpEmailLive", () => {
	it("sends html over SMTP and returns the messageId", async () => {
		sendMail.mockResolvedValue({ messageId: "smtp-123" });

		const result = await sendVia(SmtpEmailLive("smtp://localhost:1025", "dev@localhost"), {
			to: "user@example.com",
			subject: "Hi",
			html: "<p>Hello</p>",
		});

		expect(result.id).toBe("smtp-123");
		expect(createTransport).toHaveBeenCalledWith("smtp://localhost:1025");
		expect(sendMail).toHaveBeenCalledWith(
			expect.objectContaining({
				from: "dev@localhost",
				to: ["user@example.com"],
				subject: "Hi",
				html: "<p>Hello</p>",
			}),
		);
	});

	it("renders react payloads to html before sending", async () => {
		sendMail.mockResolvedValue({ messageId: "smtp-react" });

		await sendVia(SmtpEmailLive("smtp://localhost:1025"), {
			to: "user@example.com",
			subject: "React",
			react: {} as React.ReactElement,
		});

		expect(render).toHaveBeenCalled();
		expect(sendMail).toHaveBeenCalledWith(expect.objectContaining({ html: "<rendered/>" }));
	});

	it("normalizes array recipients", async () => {
		sendMail.mockResolvedValue({ messageId: "smtp-multi" });

		await sendVia(SmtpEmailLive("smtp://localhost:1025"), {
			to: ["a@test.com", "b@test.com"],
			subject: "Multi",
		});

		expect(sendMail).toHaveBeenCalledWith(
			expect.objectContaining({ to: ["a@test.com", "b@test.com"] }),
		);
	});

	it("fails with EmailError when the transport rejects", async () => {
		sendMail.mockRejectedValue(new Error("connection refused"));

		await expect(
			sendVia(SmtpEmailLive("smtp://localhost:1025"), {
				to: "user@example.com",
				subject: "Boom",
				html: "x",
			}),
		).rejects.toThrow("connection refused");
	});

	it("closes the transport when the scope ends", async () => {
		sendMail.mockResolvedValue({ messageId: "smtp-close" });

		await sendVia(SmtpEmailLive("smtp://localhost:1025"), {
			to: "u@e.com",
			subject: "s",
			html: "h",
		});

		expect(close).toHaveBeenCalled();
	});
});

describe("resolveEmailLayer precedence", () => {
	it("prefers SMTP over a real Resend API key", async () => {
		sendMail.mockResolvedValue({ messageId: "smtp-wins" });

		const env = parseEnv({
			...rawCore,
			SMTP_URL: "smtp://localhost:1025",
			RESEND_API_KEY: "re_real_key_123",
		});

		const program = Effect.gen(function* () {
			const email = yield* Email;
			return yield* email.send({ to: "u@e.com", subject: "s", html: "h" });
		});

		const result = await Effect.runPromise(
			Effect.scoped(program.pipe(Effect.provide(resolveEmailLayer(env)))),
		);

		expect(result.id).toBe("smtp-wins");
		expect(sendMail).toHaveBeenCalled();
	});
});
