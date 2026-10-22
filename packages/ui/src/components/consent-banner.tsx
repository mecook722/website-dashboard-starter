"use client";

import * as React from "react";
import { cn } from "../lib/utils";
import { Button } from "./button";

// Pure presentational banner. State + persistence live in the consent
// provider (`@repo/ui/hooks/use-consent`) so analytics providers can react
// to changes without owning UI.

export interface ConsentBannerCopy {
	readonly title: string;
	readonly body: string;
	readonly accept: string;
	readonly decline: string;
}

export interface ConsentBannerProps {
	readonly open: boolean;
	readonly onAccept: () => void;
	readonly onDecline: () => void;
	readonly copy: ConsentBannerCopy;
	readonly className?: string;
}

export function ConsentBanner({ open, onAccept, onDecline, copy, className }: ConsentBannerProps) {
	if (!open) return null;
	return (
		<aside
			aria-live="polite"
			aria-label={copy.title}
			className={cn(
				"fixed bottom-4 right-4 z-50 w-[calc(100vw-2rem)] max-w-sm rounded-lg border bg-background p-4 shadow-lg",
				className,
			)}
		>
			<p className="text-sm font-semibold">{copy.title}</p>
			<p className="mt-1 text-sm text-muted-foreground">{copy.body}</p>
			<div className="mt-3 flex justify-end gap-2">
				<Button size="sm" variant="ghost" onClick={onDecline}>
					{copy.decline}
				</Button>
				<Button size="sm" onClick={onAccept}>
					{copy.accept}
				</Button>
			</div>
		</aside>
	);
}
