import type { Metadata } from "next";
import Script from "next/script";
import { AnalyticsProviders } from "../components/analytics";
import "./globals.css";

export const metadata: Metadata = {
	title: "Starter App",
	description: "Production-ready Next.js starter",
};

// GA Consent Mode v2 default. Per Next.js docs, `beforeInteractive` must
// live in the root layout — and "Cookie consent managers" is the canonical
// use case. Gated on the env var so we don't inject a no-op script when
// GA isn't configured.
const gaMeasurementId = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID;

export default function RootLayout({ children }: { children: React.ReactNode }) {
	return (
		<html lang="en">
			<body className="min-h-screen bg-background font-sans antialiased">
				{gaMeasurementId ? (
					<Script id="ga-consent-default" strategy="beforeInteractive">{`
						window.dataLayer = window.dataLayer || [];
						function gtag(){dataLayer.push(arguments);}
						window.gtag = gtag;
						gtag('consent', 'default', {
							analytics_storage: 'denied',
							ad_storage: 'denied',
							ad_user_data: 'denied',
							ad_personalization: 'denied',
							wait_for_update: 500
						});
					`}</Script>
				) : null}
				<AnalyticsProviders
					posthogKey={process.env.NEXT_PUBLIC_POSTHOG_KEY}
					posthogHost={process.env.NEXT_PUBLIC_POSTHOG_HOST}
					gaMeasurementId={gaMeasurementId}
				>
					{children}
				</AnalyticsProviders>
			</body>
		</html>
	);
}
