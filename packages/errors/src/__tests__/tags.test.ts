import { describe, expect, it } from "vitest";
import { DbError, ForbiddenError, NotFoundError, ValidationError } from "../index";

describe("shared tagged errors", () => {
	const instances = [
		new DbError({ message: "connection lost", retryable: true }),
		new NotFoundError({ message: "no such user", entity: "User" }),
		new ForbiddenError({ message: "not allowed" }),
		new ValidationError({ message: "end before start", field: "endDate" }),
	];

	it("has a unique `_tag` per error — the invariant the boundary relies on", () => {
		const tags = instances.map((error) => error._tag);
		expect(new Set(tags).size).toBe(tags.length);
	});

	it("satisfies the runAction boundary contract: string `_tag` and `message`", () => {
		for (const error of instances) {
			expect(typeof error._tag).toBe("string");
			expect(typeof error.message).toBe("string");
		}
	});
});
