"use client";

import { useConsent } from "@repo/ui";
import type { PostHog } from "posthog-js";
import * as React from "react";

// Browser PostHog wiring.
//
// Pre-consent: initialised with `persistence: 'memory'`,
// `opt_out_capturing_by_default: true`, autocapture and pageviews off — no
// cookies, no localStorage, nothing sent. (PostHog is still loaded so a
// manual `capture()` is possible if you really want server-anchored
// cookieless counts, but the default behaviour is silent.)
//
// On consent grant: `posthog.set_config({ persistence: 'localStorage+
// cookie', ... })` + `opt_in_capturing()` + a one-shot `$pageview`.
// On consent denial: `opt_out_capturing()` + tighten config (in case the
// SDK was already loaded in a less-restrictive state from a prior accept).

interface Props {
	readonly apiKey: string;
	readonly host?: string;
	readonly children: React.ReactNode;
}

export function PostHogProvider({ apiKey, host, children }: Props) {
	const { status } = useConsent();
	const posthogRef = React.useRef<PostHog | null>(null);

	React.useEffect(() => {
		if (!apiKey) return;
		let cancelled = false;

		// Single load+apply effect. The dynamic import is cached by the
		// browser, so re-running this effect on status change is cheap and
		// avoids the dual-effect race from the prior version.
		import("posthog-js").then(({ default: posthog }) => {
			if (cancelled) return;

			const granted = status === "granted";
			if (!posthogRef.current) {
				posthog.init(apiKey, {
					api_host: host || "https://us.i.posthog.com",
					persistence: granted ? "localStorage+cookie" : "memory",
					disable_persistence: !granted,
					disable_cookie: !granted,
					autocapture: granted,
					capture_pageview: granted,
					capture_pageleave: granted,
					opt_out_capturing_by_default: !granted,
					respect_dnt: true,
				});
				posthogRef.current = posthog;
				if (granted) {
					posthog.opt_in_capturing();
				}
				return;
			}

			// Already initialised — react to a subsequent consent change.
			if (granted) {
				posthog.set_config({
					persistence: "localStorage+cookie",
					disable_persistence: false,
					disable_cookie: false,
					autocapture: true,
					capture_pageview: true,
					capture_pageleave: true,
				});
				posthog.opt_in_capturing();
				posthog.capture("$pageview");
			} else {
				posthog.opt_out_capturing();
				posthog.set_config({
					persistence: "memory",
					disable_persistence: true,
					disable_cookie: true,
					autocapture: false,
					capture_pageview: false,
					capture_pageleave: false,
				});
			}
		});

		return () => {
			cancelled = true;
		};
	}, [apiKey, host, status]);

	return <>{children}</>;
}
