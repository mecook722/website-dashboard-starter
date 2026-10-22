"use client";

import { consent as consentCopy } from "@repo/copy";
import { ConsentBanner, ConsentProvider, useConsent } from "@repo/ui";
import { GoogleAnalyticsProvider } from "./ga-provider";
import { PostHogProvider } from "./posthog-provider";

interface Props {
	readonly posthogKey?: string;
	readonly posthogHost?: string;
	readonly gaMeasurementId?: string;
	readonly children: React.ReactNode;
}

function BannerSlot() {
	const { status, hydrated, accept, decline } = useConsent();
	// Only reveal the banner after the provider has read localStorage. This
	// avoids a one-frame flicker for returning users who already accepted
	// or declined.
	return (
		<ConsentBanner
			open={hydrated && status === "undecided"}
			onAccept={accept}
			onDecline={decline}
			copy={consentCopy}
		/>
	);
}

export function AnalyticsProviders({ posthogKey, posthogHost, gaMeasurementId, children }: Props) {
	const inner = (
		<>
			{children}
			<BannerSlot />
		</>
	);

	const withPosthog = posthogKey ? (
		<PostHogProvider apiKey={posthogKey} host={posthogHost}>
			{inner}
		</PostHogProvider>
	) : (
		inner
	);

	const withGa = gaMeasurementId ? (
		<GoogleAnalyticsProvider measurementId={gaMeasurementId}>{withPosthog}</GoogleAnalyticsProvider>
	) : (
		withPosthog
	);

	return <ConsentProvider>{withGa}</ConsentProvider>;
}
