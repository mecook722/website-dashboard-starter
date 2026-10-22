import { describe, expect, it } from "vitest";
import { ADMIN_ROLE, isAdmin } from "../roles";

describe("isAdmin", () => {
	it("is true when the session user's role is admin", () => {
		expect(isAdmin({ user: { role: ADMIN_ROLE } })).toBe(true);
	});

	it("is false for a non-admin role", () => {
		expect(isAdmin({ user: { role: "user" } })).toBe(false);
	});

	it("is false when role is missing, null, or undefined", () => {
		expect(isAdmin({ user: {} })).toBe(false);
		expect(isAdmin({ user: { role: null } })).toBe(false);
		expect(isAdmin({ user: { role: undefined } })).toBe(false);
	});

	it("is false when there is no user or no session", () => {
		expect(isAdmin({ user: null })).toBe(false);
		expect(isAdmin({})).toBe(false);
		expect(isAdmin(null)).toBe(false);
	});

	it("does not treat an arbitrary string as admin (no privilege via typo)", () => {
		expect(isAdmin({ user: { role: "administrator" } })).toBe(false);
		expect(isAdmin({ user: { role: "Admin" } })).toBe(false);
	});
});
