import { Context, Data, type Effect } from "effect";

export class ObservabilityError extends Data.TaggedError("ObservabilityError")<{
	message: string;
}> {}

export class Observability extends Context.Tag("Observability")<
	Observability,
	{
		readonly captureException: (
			error: Error,
			context?: Record<string, unknown>,
		) => Effect.Effect<void, ObservabilityError>;
		readonly captureMessage: (
			message: string,
			level?: "info" | "warning" | "error",
		) => Effect.Effect<void, ObservabilityError>;
		readonly setUser: (user: { id: string; email?: string }) => Effect.Effect<void>;
		readonly flush: () => Effect.Effect<void, ObservabilityError>;
	}
>() {}
