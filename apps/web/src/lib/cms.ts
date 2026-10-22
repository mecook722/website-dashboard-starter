import { isActiveValue } from "@repo/config";

export interface CmsPage {
	readonly title: string;
	readonly slug: string;
}

interface GetCmsPageOptions {
	/** CMS base URL; defaults to `process.env.CMS_URL`. */
	readonly baseUrl?: string;
	/** Injected for testing; defaults to the global `fetch`. */
	readonly fetchImpl?: typeof fetch;
}

/**
 * Fetch a published page from the Payload CMS REST API.
 *
 * Returns `null` when the CMS is not configured (`CMS_URL` unset/placeholder) or
 * unreachable, so `apps/web` NEVER hard-requires the CMS being deployed — callers
 * fall back to `packages/copy` defaults. The response shape is validated at the
 * boundary, so a malformed payload also degrades to `null` rather than throwing.
 */
export async function getCmsPage(
	slug: string,
	options: GetCmsPageOptions = {},
): Promise<CmsPage | null> {
	const baseUrl = options.baseUrl ?? process.env.CMS_URL;
	if (!isActiveValue(baseUrl)) return null;

	const doFetch = options.fetchImpl ?? fetch;
	const url = `${baseUrl.replace(/\/$/, "")}/api/pages?where[slug][equals]=${encodeURIComponent(slug)}&limit=1`;

	try {
		const res = await doFetch(url);
		if (!res.ok) return null;
		const data = (await res.json()) as {
			docs?: Array<{ title?: unknown; slug?: unknown }>;
		};
		const doc = data.docs?.[0];
		if (!doc || typeof doc.title !== "string" || typeof doc.slug !== "string") return null;
		return { title: doc.title, slug: doc.slug };
	} catch {
		return null;
	}
}
