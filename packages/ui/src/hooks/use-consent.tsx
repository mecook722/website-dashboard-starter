"use client";

import * as React from "react";

// Three-state consent: undecided (no choice yet — banner is visible),
// granted (user accepted analytics), denied (user declined). Persisted in
// localStorage so the choice survives reloads but stays per-device.
//
// Pre-consent behavior is owned by the analytics provider that consumes
// this hook — cookieless modes, deferred SDK load, etc. This module is
// SDK-agnostic on purpose.

export type ConsentStatus = "undecided" | "granted" | "denied";

interface ConsentContextValue {
	status: ConsentStatus;
	// True once the provider has hydrated from localStorage on the client.
	// Consumers (especially the banner) should treat `status` as
	// authoritative only when this is true — otherwise returning users with
	// a stored decision get a one-frame flicker of the "undecided" banner.
	hydrated: boolean;
	accept: () => void;
	decline: () => void;
	reset: () => void;
}

const ConsentContext = React.createContext<ConsentContextValue | null>(null);

const STORAGE_KEY = "analytics-consent";

function readStored(): ConsentStatus {
	if (typeof window === "undefined") return "undecided";
	try {
		const raw = window.localStorage.getItem(STORAGE_KEY);
		if (raw === "granted" || raw === "denied") return raw;
	} catch {
		// localStorage can throw in private browsing — treat as undecided.
	}
	return "undecided";
}

function writeStored(status: ConsentStatus): void {
	if (typeof window === "undefined") return;
	try {
		if (status === "undecided") window.localStorage.removeItem(STORAGE_KEY);
		else window.localStorage.setItem(STORAGE_KEY, status);
	} catch {
		// Best-effort. If storage is unavailable, consent is session-only.
	}
}

export function ConsentProvider({ children }: { children: React.ReactNode }) {
	// Start as "undecided" + not-hydrated on both server and first client
	// render to avoid hydration mismatch. Sync from localStorage in an
	// effect; flip hydrated=true so consumers can stop hiding their UI.
	const [status, setStatus] = React.useState<ConsentStatus>("undecided");
	const [hydrated, setHydrated] = React.useState(false);

	React.useEffect(() => {
		setStatus(readStored());
		setHydrated(true);
		const onStorage = (e: StorageEvent) => {
			if (e.key === STORAGE_KEY) setStatus(readStored());
		};
		window.addEventListener("storage", onStorage);
		return () => window.removeEventListener("storage", onStorage);
	}, []);

	const value = React.useMemo<ConsentContextValue>(
		() => ({
			status,
			hydrated,
			accept: () => {
				writeStored("granted");
				setStatus("granted");
			},
			decline: () => {
				writeStored("denied");
				setStatus("denied");
			},
			reset: () => {
				writeStored("undecided");
				setStatus("undecided");
			},
		}),
		[status, hydrated],
	);

	return <ConsentContext.Provider value={value}>{children}</ConsentContext.Provider>;
}

export function useConsent(): ConsentContextValue {
	const ctx = React.useContext(ConsentContext);
	if (!ctx) {
		throw new Error("useConsent must be used inside <ConsentProvider>");
	}
	return ctx;
}
