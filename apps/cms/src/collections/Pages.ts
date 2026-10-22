import type { CollectionConfig } from "payload";

// Editor-owned CONTENT — the boundary counterpart to packages/copy (which holds
// developer-owned UI strings that need a deploy to change). A non-developer edits
// Pages in the admin; apps/web reads them at runtime with graceful degradation
// (see apps/web/src/lib/cms.ts). Public read so the web app can fetch without auth.
export const Pages: CollectionConfig = {
	slug: "pages",
	admin: {
		useAsTitle: "title",
	},
	access: {
		read: () => true,
	},
	fields: [
		{
			name: "title",
			type: "text",
			required: true,
		},
		{
			name: "slug",
			type: "text",
			required: true,
			unique: true,
			index: true,
		},
		{
			name: "body",
			type: "richText",
		},
	],
};
