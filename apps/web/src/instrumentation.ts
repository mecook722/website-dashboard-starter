import { sentryDsn } from "@repo/observability/sentry";
import * as Sentry from "@sentry/nextjs";

// Next.js server instrumentation. Loads the runtime-specific Sentry config only
// when a real DSN is set, and forwards Next's request errors to Sentry (a no-op
// when Sentry was never initialized, i.e. Core mode).
export async function register() {
	if (!sentryDsn(process.env.NEXT_PUBLIC_SENTRY_DSN)) return;

	if (process.env.NEXT_RUNTIME === "nodejs") {
		await import("./sentry.server.config");
	}
	if (process.env.NEXT_RUNTIME === "edge") {
		await import("./sentry.edge.config");
	}
}

export const onRequestError = Sentry.captureRequestError;
