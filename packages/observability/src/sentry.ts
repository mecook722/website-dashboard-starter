import { isActiveValue } from "@repo/config";

/**
 * Returns the Sentry DSN only when it is a real, active value — `undefined` for
 * an unset or generated-placeholder value. The Next.js instrumentation files in
 * `apps/web` use this to decide whether to initialize the Sentry SDK, so Core
 * mode (no DSN) never starts Sentry.
 *
 * The Sentry SDK itself lives in the app (Next.js requires its instrumentation
 * files at the app root); this package keeps the activation decision.
 */
export function sentryDsn(value: string | undefined): string | undefined {
	return isActiveValue(value) ? value : undefined;
}
