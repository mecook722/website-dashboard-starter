import { sentryDsn } from "@repo/observability/sentry";
import * as Sentry from "@sentry/nextjs";

// Server-side Sentry init. Only runs when NEXT_PUBLIC_SENTRY_DSN is a real value
// (imported lazily from instrumentation.ts), so Core mode never starts Sentry.
const dsn = sentryDsn(process.env.NEXT_PUBLIC_SENTRY_DSN);
if (dsn) {
	Sentry.init({
		dsn,
		// Error capture only by default. Raise to sample performance traces.
		tracesSampleRate: 0,
	});
}
