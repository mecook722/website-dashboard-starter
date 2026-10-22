import {
	DeleteObjectCommand,
	GetObjectCommand,
	PutObjectCommand,
	S3Client,
} from "@aws-sdk/client-s3";
import { Effect, Layer } from "effect";
import { Storage, StorageError } from "./service";

interface S3Config {
	endpoint: string;
	accessKeyId: string;
	secretAccessKey: string;
	bucketName: string;
	publicUrl?: string;
	/** Path-style addressing (host/bucket/key). Required for MinIO; R2 uses virtual-host. */
	forcePathStyle?: boolean;
}

/**
 * S3-compatible storage layer. Backs both Cloudflare R2 (virtual-host endpoint)
 * and a local MinIO endpoint (path-style) — they differ only in `endpoint` and
 * `forcePathStyle`, so the upload/download/remove logic is shared.
 */
export const S3StorageLive = (config: S3Config) => {
	const client = new S3Client({
		region: "auto",
		endpoint: config.endpoint,
		forcePathStyle: config.forcePathStyle ?? false,
		credentials: {
			accessKeyId: config.accessKeyId,
			secretAccessKey: config.secretAccessKey,
		},
	});

	return Layer.succeed(Storage, {
		upload: (key, body, contentType) =>
			Effect.tryPromise({
				try: async () => {
					await client.send(
						new PutObjectCommand({
							Bucket: config.bucketName,
							Key: key,
							Body: body,
							ContentType: contentType,
						}),
					);
					return {
						key,
						url: config.publicUrl ? `${config.publicUrl}/${key}` : key,
						size: body.length,
						contentType,
					};
				},
				catch: (error) =>
					new StorageError({
						message: error instanceof Error ? error.message : "Upload failed",
					}),
			}),

		download: (key) =>
			Effect.tryPromise({
				try: async () => {
					const result = await client.send(
						new GetObjectCommand({
							Bucket: config.bucketName,
							Key: key,
						}),
					);
					const bytes = await result.Body?.transformToByteArray();
					return Buffer.from(bytes || []);
				},
				catch: (error) =>
					new StorageError({
						message: error instanceof Error ? error.message : "Download failed",
					}),
			}),

		remove: (key) =>
			Effect.tryPromise({
				try: async () => {
					await client.send(
						new DeleteObjectCommand({
							Bucket: config.bucketName,
							Key: key,
						}),
					);
				},
				catch: (error) =>
					new StorageError({
						message: error instanceof Error ? error.message : "Delete failed",
					}),
			}),

		getUrl: (key) => Effect.succeed(config.publicUrl ? `${config.publicUrl}/${key}` : key),
	});
};

interface R2Config {
	accountId: string;
	accessKeyId: string;
	secretAccessKey: string;
	bucketName: string;
	publicUrl?: string;
}

/** Cloudflare R2 via the S3 layer, using the account's virtual-host endpoint. */
export const R2StorageLive = (config: R2Config) =>
	S3StorageLive({
		endpoint: `https://${config.accountId}.r2.cloudflarestorage.com`,
		accessKeyId: config.accessKeyId,
		secretAccessKey: config.secretAccessKey,
		bucketName: config.bucketName,
		publicUrl: config.publicUrl,
		forcePathStyle: false,
	});
