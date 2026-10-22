"use server";

import { getAdminSession } from "@/lib/auth";
import { prisma } from "@repo/db";
import { revalidatePath } from "next/cache";

export type SetRoleResult = { ok: true } | { ok: false; error: string };

const ROLES = ["user", "admin"] as const;
type Role = (typeof ROLES)[number];

/**
 * Promote/demote a user. Reference for guarding a **server action**: this does NOT run the admin
 * layout, so it authorizes itself first — without `getAdminSession()` any signed-in user could
 * call it. Inputs from the client are untrusted, so the role is validated too.
 */
export async function setUserRole(userId: string, role: Role): Promise<SetRoleResult> {
	const session = await getAdminSession();
	if (!session) return { ok: false, error: "Forbidden" };

	if (!ROLES.includes(role)) return { ok: false, error: "Invalid role" };
	if (userId === session.user.id && role !== "admin") {
		return { ok: false, error: "You can't remove your own admin role" };
	}

	await prisma.user.update({ where: { id: userId }, data: { role } });
	revalidatePath("/users");
	return { ok: true };
}
