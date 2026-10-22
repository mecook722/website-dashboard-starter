import { Context, type Effect } from "effect";
import type { EventName, EventProperties } from "./events";

export class Analytics extends Context.Tag("Analytics")<
	Analytics,
	{
		readonly identify: (userId: string, traits?: Record<string, unknown>) => Effect.Effect<void>;
		readonly track: <E extends EventName>(
			event: E,
			properties: EventProperties<E>,
		) => Effect.Effect<void>;
		readonly page: (name?: string, properties?: Record<string, unknown>) => Effect.Effect<void>;
		readonly reset: () => Effect.Effect<void>;
	}
>() {}
