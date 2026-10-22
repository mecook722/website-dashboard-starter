import path from "node:path";
import { fileURLToPath } from "node:url";
import { postgresAdapter } from "@payloadcms/db-postgres";
import { lexicalEditor } from "@payloadcms/richtext-lexical";
import { s3Storage } from "@payloadcms/storage-s3";
import { isActiveValue } from "@repo/config";
import { type Plugin, buildConfig } from "payload";
import sharp from "sharp";
import { Media } from "./collections/Media";
import { Pages } from "./collections/Pages";
import { Users } from "./collections/Users";

const dirname = path.dirname(fileURLToPath(import.meta.url));

// Read env directly rather than through @repo/config's `parseEnv`: this config
// module loads during `next build`, where requiring every Core var (and Effect)
// would be fragile. These vars are declared in packages/config, so the
// secrets:audit gate is satisfied.
const databaseUrl = process.env.DATABASE_URL ?? "";
const payloadSecret = process.env.PAYLOAD_SECRET ?? "";
const serverURL = process.env.PAYLOAD_PUBLIC_SERVER_URL;

// Route Media uploads to Cloudflare R2 when its (cms-scoped) creds are active;
// otherwise Payload falls back to local disk — Core-safe. The isActiveValue
// guards narrow each var to a string, so the plugin config needs no casts.
const plugins: Plugin[] = [];
const r2AccountId = process.env.R2_ACCOUNT_ID;
const r2AccessKeyId = process.env.R2_ACCESS_KEY_ID;
const r2SecretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
const r2Bucket = process.env.R2_BUCKET_NAME;
if (
	isActiveValue(r2AccountId) &&
	isActiveValue(r2AccessKeyId) &&
	isActiveValue(r2SecretAccessKey) &&
	isActiveValue(r2Bucket)
) {
	plugins.push(
		s3Storage({
			collections: { media: true },
			bucket: r2Bucket,
			config: {
				endpoint: `https://${r2AccountId}.r2.cloudflarestorage.com`,
				region: "auto",
				credentials: {
					accessKeyId: r2AccessKeyId,
					secretAccessKey: r2SecretAccessKey,
				},
			},
		}),
	);
}

export default buildConfig({
	admin: {
		user: Users.slug,
	},
	collections: [Users, Media, Pages],
	plugins,
	editor: lexicalEditor(),
	secret: payloadSecret,
	serverURL,
	typescript: {
		outputFile: path.resolve(dirname, "payload-types.ts"),
	},
	db: postgresAdapter({
		pool: { connectionString: databaseUrl },
		// Isolate Payload's tables in a dedicated Postgres schema so they never
		// collide with Prisma's `public` schema. Payload and Prisma run two
		// independent migration systems against the same DATABASE_URL.
		schemaName: "payload",
	}),
	sharp,
});
