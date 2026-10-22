/**
 * Role predicates for authorization checks.
 *
 * Deliberately dependency-free (no server / Prisma / better-auth / next imports) so it can be
 * unit-tested in isolation and imported from anywhere. Authorization decisions live here, in
 * `@repo/auth`, not scattered across individual apps — keep it that way.
 *
 * `role` is a Better Auth `additionalField` on the user (see `server.ts`). It is declared with
 * `input: false`, so a client can never set its own role through sign-up/update — the only way a
 * user becomes an admin is a server-side write (see `docs/auth.md`).
 */
export const ADMIN_ROLE = "admin";
export const DEFAULT_ROLE = "user";

/** Structural shape of anything carrying a user role — a Better Auth session satisfies it. */
interface RoleBearingSession {
	user?: { role?: string | null } | null;
}

/** True only when the session's user has exactly the admin role. Null/missing → false. */
export function isAdmin(session: RoleBearingSession | null | undefined): boolean {
	return session?.user?.role === ADMIN_ROLE;
}
