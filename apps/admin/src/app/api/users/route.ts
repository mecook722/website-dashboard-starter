import { getAdminSession } from "@/lib/auth";
import { prisma } from "@repo/db";
import { NextResponse } from "next/server";

/**
 * Reference for guarding a **route handler**. Route handlers do NOT run the admin layout, so
 * without this check any signed-in (non-admin) user could read it — the edge proxy only verifies a
 * session cookie is present, never the role. Always authorize inside the handler.
 */
export async function GET() {
	const session = await getAdminSession();
	if (!session) {
		return NextResponse.json({ error: "Forbidden" }, { status: 403 });
	}

	const users = await prisma.user.findMany({
		orderBy: { createdAt: "desc" },
		take: 50,
		select: { id: true, name: true, email: true, role: true },
	});

	return NextResponse.json({ users });
}
