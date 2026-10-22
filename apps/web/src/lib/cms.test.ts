import { describe, expect, it, vi } from "vitest";
import { getCmsPage } from "./cms";

const okResponse = (body: unknown) => ({ ok: true, json: async () => body }) as unknown as Response;
const asFetch = (fn: () => Promise<Response>) => fn as unknown as typeof fetch;

describe("getCmsPage — graceful degradation", () => {
	it("returns null when the CMS is not configured", async () => {
		expect(await getCmsPage("home", { baseUrl: undefined })).toBeNull();
		expect(await getCmsPage("home", { baseUrl: "" })).toBeNull();
		expect(await getCmsPage("home", { baseUrl: "changeme-cms_url" })).toBeNull();
	});

	it("returns the page when the CMS responds", async () => {
		const fetchImpl = vi.fn(async () => okResponse({ docs: [{ title: "Home", slug: "home" }] }));
		const page = await getCmsPage("home", {
			baseUrl: "http://cms:3002",
			fetchImpl: fetchImpl as unknown as typeof fetch,
		});
		expect(page).toEqual({ title: "Home", slug: "home" });
		expect(fetchImpl).toHaveBeenCalledWith(
			expect.stringContaining("/api/pages?where[slug][equals]=home"),
		);
	});

	it("returns null when the CMS is unreachable", async () => {
		const page = await getCmsPage("home", {
			baseUrl: "http://cms:3002",
			fetchImpl: asFetch(() => Promise.reject(new Error("ECONNREFUSED"))),
		});
		expect(page).toBeNull();
	});

	it("returns null on a non-ok response", async () => {
		const page = await getCmsPage("home", {
			baseUrl: "http://cms:3002",
			fetchImpl: asFetch(() => Promise.resolve({ ok: false } as Response)),
		});
		expect(page).toBeNull();
	});

	it("returns null when no page matches or the payload is malformed", async () => {
		expect(
			await getCmsPage("home", {
				baseUrl: "http://cms:3002",
				fetchImpl: asFetch(() => Promise.resolve(okResponse({ docs: [] }))),
			}),
		).toBeNull();
		expect(
			await getCmsPage("home", {
				baseUrl: "http://cms:3002",
				fetchImpl: asFetch(() => Promise.resolve(okResponse({ docs: [{ title: 42 }] }))),
			}),
		).toBeNull();
	});
});
