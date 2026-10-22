"use client";

import { useConsent } from "@repo/ui";
import Script from "next/script";
import * as React from "react";

// Google Analytics 4 with Consent Mode v2.
//
// The consent **default** is rendered as a beforeInteractive script in
// app/layout.tsx (Next requires beforeInteractive scripts to be in the
// root layout, and it's the only way to guarantee defaults are set before
// gtag.js executes). This provider only loads gtag.js + sends the
// `consent('update', ...)` event reactively when the user grants/denies.

declare global {
	interface Window {
		// biome-ignore lint/suspicious/noExplicitAny: gtag is variadic by spec.
		dataLayer: any[];
		// biome-ignore lint/suspicious/noExplicitAny: gtag is variadic by spec.
		gtag: (...args: any[]) => void;
	}
}

interface Props {
	readonly measurementId: string;
	readonly children: React.ReactNode;
}

export function GoogleAnalyticsProvider({ measurementId, children }: Props) {
	const { status } = useConsent();

	React.useEffect(() => {
		if (!measurementId) return;
		if (typeof window === "undefined") return;
		if (typeof window.gtag !== "function") return;
		window.gtag("consent", "update", {
			analytics_storage: status === "granted" ? "granted" : "denied",
			ad_storage: status === "granted" ? "granted" : "denied",
			ad_user_data: status === "granted" ? "granted" : "denied",
			ad_personalization: status === "granted" ? "granted" : "denied",
		});
	}, [measurementId, status]);

	if (!measurementId) return <>{children}</>;

	return (
		<>
			<Script
				src={`https://www.googletagmanager.com/gtag/js?id=${measurementId}`}
				strategy="afterInteractive"
			/>
			<Script id="ga-init" strategy="afterInteractive">{`
				gtag('js', new Date());
				gtag('config', '${measurementId}', { anonymize_ip: true });
			`}</Script>
			{children}
		</>
	);
}
