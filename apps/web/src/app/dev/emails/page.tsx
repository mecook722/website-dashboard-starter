import { extractOtp, isDevInboxEnabled } from "@/lib/dev-gate";
import { prisma } from "@repo/db";
import { notFound } from "next/navigation";

// Local-dev email inbox: shows emails captured by DevInboxEmailLive (Core mode, no real transport),
// so OTP codes are visible without a real inbox. Hard-gated to non-production (`isDevInboxEnabled`)
// — it surfaces OTP codes, so it must never render in production even if DEV_STATUS_ENABLED is set.
export const dynamic = "force-dynamic";

export default async function DevEmailsPage() {
	if (!isDevInboxEnabled()) {
		notFound();
	}

	const emails = await prisma.devEmail.findMany({
		orderBy: { createdAt: "desc" },
		take: 25,
	});

	return (
		<div className="mx-auto max-w-3xl p-8">
			<h1 className="text-2xl font-bold">Dev email inbox</h1>
			<p className="mt-1 text-sm text-muted-foreground">
				Emails captured locally by <code>DevInboxEmailLive</code>. Development only — never
				populated in production.
			</p>

			{emails.length === 0 ? (
				<p className="mt-8 text-muted-foreground">
					No emails captured yet. Trigger a sign-in or registration to see OTP codes here.
				</p>
			) : (
				<ul className="mt-8 flex flex-col gap-4">
					{emails.map((email) => {
						const otp = extractOtp(email.html);
						return (
							<li key={email.id} className="rounded-lg border p-4">
								<div className="flex items-baseline justify-between gap-4">
									<span className="font-medium">{email.subject}</span>
									<time className="text-xs text-muted-foreground">
										{email.createdAt.toISOString()}
									</time>
								</div>
								<div className="mt-1 text-sm text-muted-foreground">To: {email.to}</div>
								{otp && (
									<div className="mt-3 text-sm">
										Code: <span className="font-mono text-lg font-bold tracking-widest">{otp}</span>
									</div>
								)}
							</li>
						);
					})}
				</ul>
			)}
		</div>
	);
}
