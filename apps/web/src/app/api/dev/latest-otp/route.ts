import { extractOtp, isDevInboxEnabled } from "@/lib/dev-gate";
import { prisma } from "@repo/db";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

/**
 * Dev-only helper: returns the latest OTP captured for an email address. Powers e2e (which can't
 * read a real inbox) and manual local testing. Reads the DevEmail table written by
 * DevInboxEmailLive. Hard-gated to non-production (`isDevInboxEnabled`) — it exposes OTP codes, so
 * it must never be reachable in production even if `DEV_STATUS_ENABLED` is set.
 */
export async function GET(request: NextRequest) {
	if (!isDevInboxEnabled()) {
		return NextResponse.json({ error: "Not available" }, { status: 404 });
	}

	const email = request.nextUrl.searchParams.get("email")?.trim();
	if (!email) {
		return NextResponse.json({ error: "Missing email query param" }, { status: 400 });
	}

	const latest = await prisma.devEmail.findFirst({
		where: { to: { contains: email } },
		orderBy: { createdAt: "desc" },
	});

	const otp = latest ? extractOtp(latest.html) : null;
	if (!otp) {
		return NextResponse.json({ error: "No OTP found" }, { status: 404 });
	}

	return NextResponse.json({ otp, subject: latest?.subject, sentAt: latest?.createdAt });
}
