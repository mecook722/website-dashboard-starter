"use server";

// The `"use server"` boundary for the canonical feedback slice. Next.js
// requires these modules to export only async functions, so everything else —
// the tagged error, the Valibot schema, the effect builder — lives in
// ./feedback.ts. Start there for the full copy-this-pattern walkthrough.

import { headers } from "next/headers";
import { runValidatedAction } from "../../lib/action";
import { getSession } from "../../lib/auth-server";
import { buildFeedbackEffect, feedbackInputSchema, liveDeps } from "./feedback";

/**
 * Client IP for anonymous rate-limit keying. Uses the **rightmost** `x-forwarded-for` entry — the
 * hop appended by the trusted platform proxy (Railway) — NOT the leftmost, which is the
 * client-claimed value and is trivially spoofable to rotate the rate-limit key. This assumes
 * exactly one trusted proxy in front of the app (Railway's default); behind additional proxies,
 * count in from the right accordingly.
 */
async function clientIp(): Promise<string> {
	const h = await headers();
	const forwarded = h.get("x-forwarded-for");
	if (forwarded) {
		const hops = forwarded
			.split(",")
			.map((s) => s.trim())
			.filter(Boolean);
		if (hops.length > 0) return hops[hops.length - 1];
	}
	return h.get("x-real-ip")?.trim() || "unknown";
}

/**
 * The `/feedback` server action. Validates, then runs `buildFeedbackEffect`
 * through the shared `runValidatedAction` boundary so the client receives an
 * `ActionResult`. The effect's Analytics + Jobs requirements are satisfied by
 * `AppRuntime` — no per-request layers.
 */
export async function submitFeedback(rawInput: unknown) {
	const session = await getSession();
	const userId = session?.user.id ?? null;
	const rateLimitKey = `feedback:${userId ?? (await clientIp())}`;

	return runValidatedAction("submitFeedback", feedbackInputSchema, rawInput, (input) =>
		buildFeedbackEffect(liveDeps, input, userId, rateLimitKey),
	);
}
