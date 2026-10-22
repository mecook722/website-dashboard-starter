import type { CollectionConfig } from "payload";

// Payload's own auth collection — these are CMS editors, a SEPARATE identity
// store from the Better Auth `User` table (which Prisma owns in the `public`
// schema). They never collide: Payload's tables live in the `payload` schema.
export const Users: CollectionConfig = {
	slug: "users",
	auth: true,
	admin: {
		useAsTitle: "email",
	},
	fields: [],
};
