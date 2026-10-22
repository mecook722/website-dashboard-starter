import { Context, Data, type Effect } from "effect";

export interface JobPayload {
	type: string;
	data: Record<string, unknown>;
}

export class JobError extends Data.TaggedError("JobError")<{
	message: string;
}> {}

export type JobHandler = (data: Record<string, unknown>) => Effect.Effect<void, JobError>;

export class Jobs extends Context.Tag("Jobs")<
	Jobs,
	{
		readonly enqueue: (job: JobPayload) => Effect.Effect<void, JobError>;
		readonly registerHandler: (type: string, handler: JobHandler) => Effect.Effect<void>;
	}
>() {}
