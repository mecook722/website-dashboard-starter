import { sentryDsn } from "@repo/observability/sentry";
import * as Sentry from "@sentry/nextjs";
import posthog from "posthog-js";

// Browser Sentry init. Only runs when NEXT_PUBLIC_SENTRY_DSN is a real value.
// PostHog enrichment: posthog.sentryIntegration links each Sentry exception into
// PostHog (sendExceptionsToPostHog defaults to true). PostHog's own opt-out
// (consent) still gates whether the forwarded event is sent, so this respects
// the same consent flow as the rest of the PostHog wiring.
const dsn = sentryDsn(process.env.NEXT_PUBLIC_SENTRY_DSN);
if (dsn) {
	Sentry.init({
		dsn,
		tracesSampleRate: 0,
		integrations: [posthog.sentryIntegration({ sendExceptionsToPostHog: true })],
	});
}
