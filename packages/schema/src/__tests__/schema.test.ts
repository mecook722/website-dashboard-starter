import * as v from "valibot";
import { describe, expect, expectTypeOf, it } from "vitest";
import { emailSchema } from "../common";
import { idSchema } from "../id";
import { paginationRequestSchema } from "../pagination";

describe("idSchema", () => {
	it("accepts a non-empty string", () => {
		expect(v.parse(idSchema("User"), "abc")).toBe("abc");
	});

	it("rejects an empty string", () => {
		const result = v.safeParse(idSchema("User"), "");
		expect(result.success).toBe(false);
	});

	it("brands ids so different entities are not interchangeable at the type level", () => {
		const userIdSchema = idSchema("User");
		const projectIdSchema = idSchema("Project");
		type UserId = v.InferOutput<typeof userIdSchema>;
		type ProjectId = v.InferOutput<typeof projectIdSchema>;

		expectTypeOf<UserId>().not.toEqualTypeOf<ProjectId>();
	});
});

describe("emailSchema", () => {
	it("accepts a valid email", () => {
		expect(v.parse(emailSchema, "dan@example.com")).toBe("dan@example.com");
	});

	it("rejects a non-email string", () => {
		const result = v.safeParse(emailSchema, "not-an-email");
		expect(result.success).toBe(false);
	});
});

describe("paginationRequestSchema", () => {
	it("defaults limit and offset when the input is empty", () => {
		expect(v.parse(paginationRequestSchema, {})).toEqual({ limit: 20, offset: 0 });
	});

	it("rejects a limit above 100", () => {
		const result = v.safeParse(paginationRequestSchema, { limit: 101 });
		expect(result.success).toBe(false);
	});

	it("rejects a negative offset", () => {
		const result = v.safeParse(paginationRequestSchema, { offset: -1 });
		expect(result.success).toBe(false);
	});
});
