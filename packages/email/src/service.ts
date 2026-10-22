import { Context, Data, type Effect } from "effect";
import type React from "react";

export interface SendEmailOptions {
	to: string | string[];
	subject: string;
	html?: string;
	react?: React.ReactElement;
	from?: string;
}

export class EmailError extends Data.TaggedError("EmailError")<{
	message: string;
}> {}

export class Email extends Context.Tag("Email")<
	Email,
	{
		readonly send: (options: SendEmailOptions) => Effect.Effect<{ id: string }, EmailError>;
	}
>() {}
