import { describe, expect, it } from "vitest";
import { Media } from "./Media";
import { Pages } from "./Pages";
import { Users } from "./Users";

// Lightweight shape checks for the content model — no DB, no full Payload config.
describe("cms collections", () => {
	it("Users is an auth collection", () => {
		expect(Users.slug).toBe("users");
		expect(Users.auth).toBe(true);
	});

	it("Media is an upload collection", () => {
		expect(Media.slug).toBe("media");
		expect(Media.upload).toBe(true);
	});

	it("Pages has title/slug/body fields and is publicly readable", () => {
		expect(Pages.slug).toBe("pages");
		const fieldNames = Pages.fields.map((f) => ("name" in f ? f.name : undefined));
		expect(fieldNames).toEqual(expect.arrayContaining(["title", "slug", "body"]));
		const read = Pages.access?.read;
		expect(typeof read).toBe("function");
		expect((read as () => boolean)()).toBe(true);
	});
});
