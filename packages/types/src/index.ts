import type { Session, User } from "@repo/db/types";

/**
 * Single source of truth: `User` and `Session` are Prisma-generated shapes,
 * re-exported here from `@repo/db/types` rather than hand-maintained. Don't
 * redeclare fields Prisma already generates — a schema change would silently
 * drift from a hand-written interface.
 */
export type { User, Session } from "@repo/db/types";

/** A resolved auth session: the authenticated user plus their session row. */
export interface AuthSession {
	user: User;
	session: Session;
}
