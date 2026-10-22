import { describe, expect, it } from "vitest";

// Import extractReferences directly for unit testing the AST walker.
// We do a dynamic import via a re-export to avoid coupling to the full command.
import { extractReferences } from "../commands/audit.internal";

describe("extractReferences", () => {
	it("detects process.env.FOO property access", () => {
		const src = "const x = process.env.DATABASE_URL;";
		const { statics, dynamic } = extractReferences("test.ts", src);
		expect(statics).toHaveLength(1);
		expect(statics[0]?.name).toBe("DATABASE_URL");
		expect(statics[0]?.line).toBe(1);
		expect(dynamic).toHaveLength(0);
	});

	it("detects process.env['FOO'] bracket access", () => {
		const src = `const x = process.env['STRIPE_KEY'];`;
		const { statics, dynamic } = extractReferences("test.ts", src);
		expect(statics).toHaveLength(1);
		expect(statics[0]?.name).toBe("STRIPE_KEY");
		expect(dynamic).toHaveLength(0);
	});

	it('detects process.env["FOO"] double-quoted bracket access', () => {
		const src = `const x = process.env["RESEND_API_KEY"];`;
		const { statics, dynamic } = extractReferences("test.ts", src);
		expect(statics).toHaveLength(1);
		expect(statics[0]?.name).toBe("RESEND_API_KEY");
	});

	it("classifies dynamic access as dynamic, not static", () => {
		const src = `const key = "FOO"; const x = process.env[key];`;
		const { statics, dynamic } = extractReferences("test.ts", src);
		expect(statics).toHaveLength(0);
		expect(dynamic).toHaveLength(1);
		expect(dynamic[0]?.name).toBe("<dynamic>");
	});

	it("detects multiple refs across lines", () => {
		const src = [
			"const a = process.env.A;",
			"const b = process.env.B;",
			"const c = process.env['C'];",
		].join("\n");
		const { statics } = extractReferences("test.ts", src);
		expect(statics.map((r) => r.name)).toEqual(["A", "B", "C"]);
		expect(statics[0]?.line).toBe(1);
		expect(statics[1]?.line).toBe(2);
		expect(statics[2]?.line).toBe(3);
	});

	it("ignores non-process.env accesses", () => {
		const src = "import.meta.env.FOO; env.FOO; process.foo.BAR;";
		const { statics, dynamic } = extractReferences("test.ts", src);
		expect(statics).toHaveLength(0);
		expect(dynamic).toHaveLength(0);
	});

	it("handles process.env access in object destructuring context", () => {
		const src = "const { NODE_ENV } = process.env;";
		const { statics } = extractReferences("test.ts", src);
		// Destructuring of process.env itself is not captured (no member access on the result)
		expect(statics).toHaveLength(0);
	});

	it("returns empty for files with no env refs", () => {
		const src = "const x = 1 + 2; console.log(x);";
		const { statics, dynamic } = extractReferences("test.ts", src);
		expect(statics).toHaveLength(0);
		expect(dynamic).toHaveLength(0);
	});
});
