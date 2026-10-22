import { Context, Data, type Effect } from "effect";

export interface StorageMetadata {
	key: string;
	url: string;
	size: number;
	contentType: string;
}

export class StorageError extends Data.TaggedError("StorageError")<{
	message: string;
}> {}

export class Storage extends Context.Tag("Storage")<
	Storage,
	{
		readonly upload: (
			key: string,
			body: Buffer | Uint8Array,
			contentType: string,
		) => Effect.Effect<StorageMetadata, StorageError>;
		readonly download: (key: string) => Effect.Effect<Buffer, StorageError>;
		readonly remove: (key: string) => Effect.Effect<void, StorageError>;
		readonly getUrl: (key: string) => Effect.Effect<string>;
	}
>() {}
