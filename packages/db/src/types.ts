/**
 * The ONLY sanctioned path to Prisma-generated types.
 *
 * Never import `@prisma/client` directly from app or package code — import
 * from `@repo/db/types` instead. Two reasons: it keeps the ORM swappable (a
 * future migration away from Prisma only has to update this one file), and
 * it keeps the public surface small and intentional rather than leaking
 * every generated type Prisma happens to produce.
 *
 * Add a model here when a package or app first needs its type; don't
 * pre-export the whole schema.
 */
export type {
	User,
	Session,
	Account,
	Verification,
	Feedback,
	DevEmail,
	RateLimit,
	Prisma,
} from "@prisma/client";
