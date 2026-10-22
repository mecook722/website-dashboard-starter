import { AppConfig, type Env, isActiveValue } from "@repo/config";
import { Effect, Layer } from "effect";
import { LocalStorageLive } from "./local";
import { R2StorageLive, S3StorageLive } from "./r2";
import type { Storage } from "./service";

export { Storage, StorageError, type StorageMetadata } from "./service";
export { LocalStorageLive } from "./local";
export { R2StorageLive, S3StorageLive } from "./r2";

/**
 * The selected storage backend plus its validated config. Modelled as a
 * discriminated union so the factory narrows without casts and the precedence
 * is unit-testable without constructing a live client.
 */
export type StorageSelection =
	| {
			readonly backend: "r2";
			readonly accountId: string;
			readonly accessKeyId: string;
			readonly secretAccessKey: string;
			readonly bucketName: string;
			readonly publicUrl?: string;
	  }
	| {
			readonly backend: "s3";
			readonly endpoint: string;
			readonly accessKeyId: string;
			readonly secretAccessKey: string;
			readonly bucketName: string;
			readonly publicUrl?: string;
	  }
	| { readonly backend: "local" };

/**
 * Precedence: real Cloudflare R2 credentials win; then an S3-compatible endpoint
 * (local MinIO) when access key + secret + bucket are also set; otherwise the
 * local filesystem. All gated through `isActiveValue` so placeholders never
 * activate a real backend.
 */
export function selectStorageBackend(env: Env): StorageSelection {
	const accountId = env.R2_ACCOUNT_ID;
	const accessKeyId = env.R2_ACCESS_KEY_ID;
	const secretAccessKey = env.R2_SECRET_ACCESS_KEY;
	const bucketName = env.R2_BUCKET_NAME;
	const endpoint = env.S3_ENDPOINT;

	if (
		isActiveValue(accountId) &&
		isActiveValue(accessKeyId) &&
		isActiveValue(secretAccessKey) &&
		isActiveValue(bucketName)
	) {
		return {
			backend: "r2",
			accountId,
			accessKeyId,
			secretAccessKey,
			bucketName,
			publicUrl: env.R2_PUBLIC_URL,
		};
	}

	if (
		isActiveValue(endpoint) &&
		isActiveValue(accessKeyId) &&
		isActiveValue(secretAccessKey) &&
		isActiveValue(bucketName)
	) {
		return {
			backend: "s3",
			endpoint,
			accessKeyId,
			secretAccessKey,
			bucketName,
			publicUrl: env.R2_PUBLIC_URL,
		};
	}

	return { backend: "local" };
}

export function resolveStorageLayer(env: Env): Layer.Layer<Storage> {
	const selection = selectStorageBackend(env);
	switch (selection.backend) {
		case "r2":
			return R2StorageLive({
				accountId: selection.accountId,
				accessKeyId: selection.accessKeyId,
				secretAccessKey: selection.secretAccessKey,
				bucketName: selection.bucketName,
				publicUrl: selection.publicUrl,
			});
		case "s3":
			return S3StorageLive({
				endpoint: selection.endpoint,
				accessKeyId: selection.accessKeyId,
				secretAccessKey: selection.secretAccessKey,
				bucketName: selection.bucketName,
				publicUrl: selection.publicUrl,
				forcePathStyle: true,
			});
		case "local":
			return LocalStorageLive;
	}
}

export const StorageLive: Layer.Layer<Storage, never, AppConfig> = Layer.unwrapEffect(
	Effect.gen(function* () {
		const config = yield* AppConfig;
		return resolveStorageLayer(config.env);
	}),
);
