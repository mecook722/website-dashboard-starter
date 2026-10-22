import { Effect } from "effect";
import { describe, expect, it } from "vitest";
import { S3StorageLive } from "../index";
import { Storage } from "../service";

// Round-trip against a live S3-compatible endpoint (local MinIO). Skipped unless
// S3_ENDPOINT is set, so CI and Core-mode `bun run test` stay green without MinIO.
//
// Run locally:
//   bun run kickoff --minio
//   S3_ENDPOINT=http://localhost:9000 R2_ACCESS_KEY_ID=starter \
//     R2_SECRET_ACCESS_KEY=starter-minio-password R2_BUCKET_NAME=starter-bucket \
//     bun run --filter @repo/storage test
const endpoint = process.env.S3_ENDPOINT;

describe.skipIf(!endpoint)("S3StorageLive (live MinIO)", () => {
	const layer = S3StorageLive({
		endpoint: endpoint ?? "",
		accessKeyId: process.env.R2_ACCESS_KEY_ID ?? "",
		secretAccessKey: process.env.R2_SECRET_ACCESS_KEY ?? "",
		bucketName: process.env.R2_BUCKET_NAME ?? "starter-bucket",
		publicUrl: process.env.R2_PUBLIC_URL,
		forcePathStyle: true,
	});

	it("uploads, downloads, and removes an object", async () => {
		const program = Effect.gen(function* () {
			const storage = yield* Storage;
			const key = `__test__/roundtrip-${process.pid}.txt`;
			const meta = yield* storage.upload(key, Buffer.from("hello minio"), "text/plain");
			expect(meta.key).toBe(key);
			expect(meta.size).toBe(11);

			const downloaded = yield* storage.download(key);
			expect(downloaded.toString()).toBe("hello minio");

			yield* storage.remove(key);
		});

		await Effect.runPromise(program.pipe(Effect.provide(layer)));
	});
});
