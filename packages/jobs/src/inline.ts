import { Effect, Layer, Ref } from "effect";
import { JobError, type JobHandler, Jobs } from "./service";

export const InlineJobsLive = Layer.effect(
	Jobs,
	Effect.gen(function* () {
		const handlersRef = yield* Ref.make(new Map<string, JobHandler>());

		return {
			enqueue: (job) =>
				Effect.gen(function* () {
					const handlers = yield* Ref.get(handlersRef);
					const handler = handlers.get(job.type);
					if (!handler) {
						yield* Effect.fail(
							new JobError({ message: `No handler registered for job type "${job.type}"` }),
						);
						return;
					}
					console.log(`[jobs:inline] Executing "${job.type}" inline`);
					yield* handler(job.data);
				}),

			registerHandler: (type, handler) =>
				Effect.gen(function* () {
					yield* Ref.update(handlersRef, (map) => {
						const next = new Map(map);
						next.set(type, handler);
						return next;
					});
					console.log(`[jobs:inline] Registered handler for "${type}"`);
				}),
		};
	}),
);
