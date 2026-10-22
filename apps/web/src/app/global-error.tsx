"use client";

import { errors } from "@repo/copy/errors";
import * as Sentry from "@sentry/nextjs";
import { useEffect } from "react";

// Root-level error boundary. Catches errors thrown in the root layout itself,
// so it must render its own <html>/<body>. Client boundaries can't reach the
// server Effect runtime, so capture goes through the already-initialized Sentry
// browser SDK (see instrumentation-client.ts, which forwards to PostHog). When
// no DSN is set (Core mode), Sentry was never initialized and this is a no-op —
// the boundary still renders fine.
export default function GlobalError({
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
		<html lang="en">
			<body className="min-h-screen bg-background font-sans antialiased">
				<div className="flex min-h-screen flex-col items-center justify-center gap-4 p-4 text-center">
					<h1 className="text-2xl font-semibold">{errors.boundary.title}</h1>
					<p className="text-muted-foreground">{errors.boundary.description}</p>
					<button
						type="button"
						onClick={reset}
						className="rounded-md bg-primary px-4 py-2 text-primary-foreground"
					>
						{errors.boundary.retry}
					</button>
				</div>
			</body>
		</html>
	);
}
