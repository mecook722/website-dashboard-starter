import { describe, expect, it } from "vitest";
import { isJobType, parseJobData } from "../registry";

describe("job registry", () => {
	it("recognizes registered job types", () => {
		expect(isJobType("send-welcome-email")).toBe(true);
		expect(isJobType("send-feedback-ack")).toBe(true);
		expect(isJobType("nope")).toBe(false);
	});

	it("parses a valid payload", () => {
		expect(parseJobData("send-welcome-email", { email: "a@b.com" })).toEqual({ email: "a@b.com" });
		expect(parseJobData("send-feedback-ack", { email: "a@b.com" })).toEqual({ email: "a@b.com" });
	});

	it("throws on an unknown job type", () => {
		expect(() => parseJobData("unknown", {})).toThrow('Unknown job type "unknown"');
	});

	it("throws on a payload that does not match the schema", () => {
		expect(() => parseJobData("send-welcome-email", { email: 123 })).toThrow();
		expect(() => parseJobData("send-welcome-email", {})).toThrow();
	});
});
