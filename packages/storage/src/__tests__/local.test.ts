import * as fs from "node:fs";
import * as path from "node:path";
import { Effect } from "effect";
import { afterAll, describe, expect, it } from "vitest";
import { LocalStorageLive } from "../local";
import { Storage } from "../service";

const testDir = path.join(process.cwd(), "uploads", "__test__");

afterAll(() => {
	if (fs.existsSync(testDir)) {
		fs.rmSync(testDir, { recursive: true });
	}
});

describe("LocalStorageLive", () => {
	it("upload, download, and delete cycle", async () => {
		const program = Effect.gen(function* () {
			const storage = yield* Storage;
			const content = Buffer.from("hello world");
			const key = "__test__/test-file.txt";

			// Upload
			const meta = yield* storage.upload(key, content, "text/plain");
			expect(meta.key).toBe(key);
			expect(meta.size).toBe(content.length);
			expect(meta.contentType).toBe("text/plain");

			// Download
			const downloaded = yield* storage.download(key);
			expect(downloaded.toString()).toBe("hello world");

			// Get URL
			const url = yield* storage.getUrl(key);
			expect(url).toBe(`/uploads/${key}`);

			// Delete
			yield* storage.remove(key);
		});

		await Effect.runPromise(program.pipe(Effect.provide(LocalStorageLive)));
	});

	it("rejects path traversal with ../", async () => {
		const program = Effect.gen(function* () {
			const storage = yield* Storage;
			yield* storage.upload("../../etc/malicious", Buffer.from("hack"), "text/plain");
		});

		await expect(Effect.runPromise(program.pipe(Effect.provide(LocalStorageLive)))).rejects.toThrow(
			"Path traversal detected",
		);
	});

	it("rejects path traversal in download", async () => {
		const program = Effect.gen(function* () {
			const storage = yield* Storage;
			yield* storage.download("../../../etc/passwd");
		});

		await expect(Effect.runPromise(program.pipe(Effect.provide(LocalStorageLive)))).rejects.toThrow(
			"Path traversal detected",
		);
	});

	it("rejects path traversal in delete", async () => {
		const program = Effect.gen(function* () {
			const storage = yield* Storage;
			yield* storage.remove("../../.env");
		});

		await expect(Effect.runPromise(program.pipe(Effect.provide(LocalStorageLive)))).rejects.toThrow(
			"Path traversal detected",
		);
	});
});
