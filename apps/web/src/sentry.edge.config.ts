import { sentryDsn } from "@repo/observability/sentry";
import * as Sentry from "@sentry/nextjs";

// Edge-runtime Sentry init (middleware, edge routes). Same gating as the server
// config — only initializes when NEXT_PUBLIC_SENTRY_DSN is a real value.
const dsn = sentryDsn(process.env.NEXT_PUBLIC_SENTRY_DSN);
if (dsn) {
	Sentry.init({
		dsn,
		tracesSampleRate: 0,
	});
}
