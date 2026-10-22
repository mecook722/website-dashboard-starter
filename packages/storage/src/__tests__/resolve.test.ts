import { parseEnv } from "@repo/config";
import { describe, expect, it } from "vitest";
import { resolveStorageLayer, selectStorageBackend } from "../index";
import { LocalStorageLive } from "../local";

const rawCore = {
	DATABASE_URL: "postgresql://user:pass@localhost:5432/test",
	BETTER_AUTH_SECRET: "a-very-long-secret-that-is-at-least-32-characters",
	BETTER_AUTH_URL: "http://localhost:3000",
};

const realR2 = {
	R2_ACCOUNT_ID: "acct_real",
	R2_ACCESS_KEY_ID: "akid_real",
	R2_SECRET_ACCESS_KEY: "secret_real",
	R2_BUCKET_NAME: "bucket_real",
};

// MinIO sets S3_ENDPOINT + credentials + bucket, but NOT R2_ACCOUNT_ID.
const minio = {
	S3_ENDPOINT: "http://localhost:9000",
	R2_ACCESS_KEY_ID: "minio_key",
	R2_SECRET_ACCESS_KEY: "minio_secret",
	R2_BUCKET_NAME: "starter-bucket",
};

describe("resolveStorageLayer", () => {
	it("falls back to local filesystem in Core mode (no integration env)", () => {
		expect(resolveStorageLayer(parseEnv(rawCore))).toBe(LocalStorageLive);
	});

	it("falls back to local when R2 credentials are generated placeholders", () => {
		const env = parseEnv({
			...rawCore,
			R2_ACCOUNT_ID: "changeme-r2_account_id",
			R2_ACCESS_KEY_ID: "changeme-r2_access_key_id",
			R2_SECRET_ACCESS_KEY: "changeme-r2_secret_access_key",
			R2_BUCKET_NAME: "changeme-r2_bucket_name",
		});
		expect(resolveStorageLayer(env)).toBe(LocalStorageLive);
	});

	it("falls back to local when only some R2 credentials are set", () => {
		const env = parseEnv({ ...rawCore, R2_ACCOUNT_ID: "acct_real" });
		expect(resolveStorageLayer(env)).toBe(LocalStorageLive);
	});

	it("selects R2 only when all four credentials are real", () => {
		const env = parseEnv({ ...rawCore, ...realR2 });
		expect(resolveStorageLayer(env)).not.toBe(LocalStorageLive);
	});

	it("selects S3 (MinIO) when S3_ENDPOINT + credentials + bucket are set", () => {
		const env = parseEnv({ ...rawCore, ...minio });
		expect(resolveStorageLayer(env)).not.toBe(LocalStorageLive);
	});

	it("falls back to local when S3_ENDPOINT is a generated placeholder", () => {
		const env = parseEnv({ ...rawCore, ...minio, S3_ENDPOINT: "changeme-s3_endpoint" });
		expect(resolveStorageLayer(env)).toBe(LocalStorageLive);
	});

	it("falls back to local when S3_ENDPOINT is set but credentials are missing", () => {
		const env = parseEnv({ ...rawCore, S3_ENDPOINT: "http://localhost:9000" });
		expect(resolveStorageLayer(env)).toBe(LocalStorageLive);
	});
});

describe("selectStorageBackend precedence", () => {
	it("returns local in Core mode", () => {
		expect(selectStorageBackend(parseEnv(rawCore)).backend).toBe("local");
	});

	it("returns r2 when all four R2 credentials are real", () => {
		expect(selectStorageBackend(parseEnv({ ...rawCore, ...realR2 })).backend).toBe("r2");
	});

	it("returns s3 when S3_ENDPOINT + credentials + bucket are set (no account id)", () => {
		expect(selectStorageBackend(parseEnv({ ...rawCore, ...minio })).backend).toBe("s3");
	});

	it("prefers real R2 over S3_ENDPOINT when both are configured", () => {
		const env = parseEnv({ ...rawCore, ...realR2, S3_ENDPOINT: "http://localhost:9000" });
		expect(selectStorageBackend(env).backend).toBe("r2");
	});

	it("carries the validated S3 config on the selection", () => {
		const selection = selectStorageBackend(parseEnv({ ...rawCore, ...minio }));
		expect(selection).toMatchObject({
			backend: "s3",
			endpoint: "http://localhost:9000",
			bucketName: "starter-bucket",
		});
	});
});
