import { Effect, Layer, Ref } from "effect";
import { PostHog } from "posthog-node";
import { Observability, ObservabilityError } from "./service";

export const PostHogObservabilityLive = (apiKey: string, host?: string) =>
	Layer.scoped(
		Observability,
		Effect.gen(function* () {
			const client = new PostHog(apiKey, { host: host || "https://us.i.posthog.com" });
			const userRef = yield* Ref.make<{ id: string; email?: string } | null>(null);

			yield* Effect.addFinalizer(() =>
				Effect.tryPromise({
					try: () => client.shutdown(),
					catch: () => undefined as never,
				}).pipe(Effect.orElseSucceed(() => {})),
			);

			return {
				captureException: (error: Error, context?: Record<string, unknown>) =>
					Effect.gen(function* () {
						const user = yield* Ref.get(userRef);
						yield* Effect.try({
							try: () => {
								client.captureException(error, user?.id ?? "server", context);
							},
							catch: (e) =>
								new ObservabilityError({
									message: e instanceof Error ? e.message : "Failed to capture exception",
								}),
						});
					}),
				captureMessage: (message: string, level: "info" | "warning" | "error" = "info") =>
					Effect.gen(function* () {
						const user = yield* Ref.get(userRef);
						yield* Effect.try({
							try: () => {
								client.capture({
									distinctId: user?.id ?? "server",
									event: "$message",
									properties: { message, level },
								});
							},
							catch: (e) =>
								new ObservabilityError({
									message: e instanceof Error ? e.message : "Failed to capture message",
								}),
						});
					}),
				setUser: (user: { id: string; email?: string }) => Ref.set(userRef, user),
				flush: () =>
					Effect.tryPromise({
						try: () => client.flush(),
						catch: (e) =>
							new ObservabilityError({
								message: e instanceof Error ? e.message : "Failed to flush",
							}),
					}),
			};
		}),
	);
