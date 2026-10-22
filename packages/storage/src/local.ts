import * as fs from "node:fs";
import * as path from "node:path";
import { Effect, Layer } from "effect";
import { Storage, StorageError } from "./service";

// Default to <cwd>/public/uploads so Next.js (running with cwd=apps/web)
// serves uploaded files as static assets at /uploads/*. Override with
// LOCAL_UPLOADS_DIR for non-Next consumers (workers, scripts).
const UPLOADS_DIR = path.resolve(
	process.env.LOCAL_UPLOADS_DIR?.trim() || path.join(process.cwd(), "public", "uploads"),
);

function safePath(key: string): string {
	const resolved = path.resolve(UPLOADS_DIR, key);
	if (!resolved.startsWith(UPLOADS_DIR + path.sep) && resolved !== UPLOADS_DIR) {
		throw new Error("Path traversal detected");
	}
	return resolved;
}

export const LocalStorageLive = Layer.succeed(Storage, {
	upload: (key, body, contentType) =>
		Effect.try({
			try: () => {
				const filePath = safePath(key);
				const dir = path.dirname(filePath);
				fs.mkdirSync(dir, { recursive: true });
				fs.writeFileSync(filePath, body);
				return {
					key,
					url: `/uploads/${key}`,
					size: body.length,
					contentType,
				};
			},
			catch: (error) =>
				new StorageError({
					message: error instanceof Error ? error.message : "Local upload failed",
				}),
		}),

	download: (key) =>
		Effect.try({
			try: () => {
				const filePath = safePath(key);
				return fs.readFileSync(filePath);
			},
			catch: (error) =>
				new StorageError({
					message: error instanceof Error ? error.message : "Local download failed",
				}),
		}),

	remove: (key) =>
		Effect.try({
			try: () => {
				const filePath = safePath(key);
				if (fs.existsSync(filePath)) {
					fs.unlinkSync(filePath);
				}
			},
			catch: (error) =>
				new StorageError({
					message: error instanceof Error ? error.message : "Local delete failed",
				}),
		}),

	getUrl: (key) => Effect.succeed(`/uploads/${key}`),
});
