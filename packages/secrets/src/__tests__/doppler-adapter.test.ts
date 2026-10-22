import { describe, expect, it } from "vitest";
import { parseDopplerEnv } from "../adapters/doppler";

describe("parseDopplerEnv", () => {
	it("parses plain KEY=value lines", () => {
		const m = parseDopplerEnv("DATABASE_URL=postgres://x\nPORT=3000");
		expect(m.get("DATABASE_URL")).toBe("postgres://x");
		expect(m.get("PORT")).toBe("3000");
	});

	it("strips a single wrapping quote pair (Doppler env format)", () => {
		const m = parseDopplerEnv(`A="hello world"\nB='single'`);
		expect(m.get("A")).toBe("hello world");
		expect(m.get("B")).toBe("single");
	});

	it("keeps '=' inside values and unmatched quotes intact", () => {
		const m = parseDopplerEnv(`URL=https://x?a=1&b=2\nQ="oops`);
		expect(m.get("URL")).toBe("https://x?a=1&b=2");
		expect(m.get("Q")).toBe('"oops');
	});

	it("ignores blanks and comments", () => {
		const m = parseDopplerEnv("# comment\n\nDATABASE_URL=x\n");
		expect(m.size).toBe(1);
		expect(m.get("DATABASE_URL")).toBe("x");
	});
});
