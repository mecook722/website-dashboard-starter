"use client";

import { errors } from "@repo/copy/errors";
import { Button } from "@repo/ui/components/button";
import * as Sentry from "@sentry/nextjs";
import { useEffect } from "react";

// Route-level error boundary. Renders inside the root layout (no <html>/<body>),
// so it keeps the app chrome around the error state. Same capture path as
// global-error.tsx: the browser Sentry SDK, a no-op in Core mode (no DSN).
export default function RouteError({
	error,
	reset,
}: {
	error: Error & { digest?: string };
	reset: () => void;
}) {
	useEffect(() => {
		Sentry.captureException(error);
	}, [error]);

	return (
		<div className="flex min-h-[50vh] flex-col items-center justify-center gap-4 p-4 text-center">
			<h1 className="text-2xl font-semibold">{errors.boundary.title}</h1>
			<p className="text-muted-foreground">{errors.boundary.description}</p>
			<Button type="button" onClick={reset}>
				{errors.boundary.retry}
			</Button>
		</div>
	);
}
