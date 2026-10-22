import type { APIRequestContext } from "@playwright/test";

// The OTP arrives by email; locally that's captured by DevInboxEmailLive and read back through the
// dev-only /api/dev/latest-otp endpoint. Poll briefly — the send is best-effort/async.
export async function fetchOtp(request: APIRequestContext, email: string): Promise<string> {
	for (let attempt = 0; attempt < 15; attempt++) {
		const res = await request.get(`/api/dev/latest-otp?email=${encodeURIComponent(email)}`);
		if (res.ok()) {
			const body = (await res.json()) as { otp?: string };
			if (body.otp) return body.otp;
		}
		await new Promise((resolve) => setTimeout(resolve, 300));
	}
	throw new Error(`No OTP captured for ${email}`);
}
