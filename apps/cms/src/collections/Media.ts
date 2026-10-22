import type { CollectionConfig } from "payload";

// Uploads to local disk by default; CMS-3 wires this through Cloudflare R2 via
// @payloadcms/storage-s3 reusing the already-cms-scoped R2_* vars.
export const Media: CollectionConfig = {
	slug: "media",
	upload: true,
	fields: [
		{
			name: "alt",
			type: "text",
		},
	],
};
