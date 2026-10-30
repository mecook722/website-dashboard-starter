import * as v from "valibot";
import { secretMeta } from "./meta";

// The database and login vars are optional here: a simple website has neither. Prisma and
// Better Auth read them directly and fail loudly at first use, so a dashboard or app that
// forgets them still breaks visibly. When set, they must be well-formed.
const coreSchema = v.object({
	DATABASE_URL: v.pipe(
		v.optional(v.pipe(v.string(), v.url())),
		secretMeta({ scope: "shared", sensitive: true, description: "PostgreSQL connection string" }),
	),
	BETTER_AUTH_SECRET: v.pipe(
		v.optional(v.pipe(v.string(), v.minLength(32))),
		secretMeta({
			scope: "shared",
			sensitive: true,
			description: "Better Auth signing secret (min 32 chars)",
		}),
	),
	BETTER_AUTH_URL: v.pipe(
		v.optional(v.pipe(v.string(), v.url())),
		secretMeta({ scope: "shared", sensitive: false, description: "Better Auth base URL" }),
	),
	NEXT_PUBLIC_BETTER_AUTH_URL: v.pipe(
		v.optional(v.pipe(v.string(), v.url())),
		secretMeta({
			scope: ["web", "admin"],
			sensitive: false,
			description:
				"Better Auth base URL exposed to the browser. Required for admin (cross-origin); web falls back to its own origin.",
		}),
	),
	AUTH_COOKIE_DOMAIN: v.pipe(
		v.optional(v.string()),
		secretMeta({
			scope: "shared",
			sensitive: false,
			description:
				"Leading-dot domain shared by web + admin (e.g. .example.com). Leave unset in dev.",
		}),
	),
	AUTH_TRUSTED_ORIGINS: v.pipe(
		v.optional(v.string()),
		secretMeta({
			scope: "shared",
			sensitive: false,
			description:
				"Comma-separated absolute URLs allowed to share the session (e.g. https://example.com,https://admin.example.com)",
		}),
	),
	NODE_ENV: v.optional(v.picklist(["development", "production", "test"]), "development"),
});

const integratedSchema = v.object({
	// Analytics (PostHog)
	POSTHOG_KEY: v.pipe(
		v.optional(v.string()),
		secretMeta({ scope: ["web", "worker"], sensitive: true, description: "PostHog server key" }),
	),
	POSTHOG_HOST: v.pipe(
		v.optional(v.string()),
		secretMeta({
			scope: ["web", "worker"],
			sensitive: false,
			description: "PostHog API host",
		}),
	),
	NEXT_PUBLIC_POSTHOG_KEY: v.pipe(
		v.optional(v.string()),
		secretMeta({
			scope: ["web", "admin"],
			sensitive: false,
			description: "PostHog browser key",
		}),
	),
	NEXT_PUBLIC_POSTHOG_HOST: v.pipe(
		v.optional(v.string()),
		secretMeta({
			scope: ["web", "admin"],
			sensitive: false,
			description: "PostHog browser host",
		}),
	),
	NEXT_PUBLIC_GA_MEASUREMENT_ID: v.pipe(
		v.optional(v.string()),
		secretMeta({
			scope: ["web", "admin"],
			sensitive: false,
			description:
				"Google Analytics 4 measurement ID (G-XXXXXXXXXX). Loads with consent-mode-v2 defaults denied.",
		}),
	),

	// Email (Resend)
	RESEND_API_KEY: v.pipe(
		v.optional(v.string()),
		secretMeta({ scope: ["web", "worker"], sensitive: true, description: "Resend API key" }),
	),
	EMAIL_FROM: v.pipe(
		v.optional(v.string()),
		secretMeta({
			scope: ["web", "worker"],
			sensitive: false,
			description: "Default From: address",
		}),
	),

	// Storage (Cloudflare R2)
	R2_ACCOUNT_ID: v.pipe(
		v.optional(v.string()),
		secretMeta({
			scope: ["web", "worker", "cms"],
			sensitive: true,
			description: "Cloudflare R2 account ID",
		}),
	),
	R2_ACCESS_KEY_ID: v.pipe(
		v.optional(v.string()),
		secretMeta({
			scope: ["web", "worker", "cms"],
			sensitive: true,
			description: "Cloudflare R2 access key ID",
		}),
	),
	R2_SECRET_ACCESS_KEY: v.pipe(
		v.optional(v.string()),
		secretMeta({
			scope: ["web", "worker", "cms"],
			sensitive: true,
			description: "Cloudflare R2 secret access key",
		}),
	),
	R2_BUCKET_NAME: v.pipe(
		v.optional(v.string()),
		secretMeta({
			scope: ["web", "worker", "cms"],
			sensitive: false,
			description: "Cloudflare R2 bucket name",
		}),
	),
	R2_PUBLIC_URL: v.pipe(
		v.optional(v.string()),
		secretMeta({
			scope: ["web", "worker", "cms"],
			sensitive: false,
			description: "Cloudflare R2 public URL",
		}),
	),

	// Storage (local override)
	LOCAL_UPLOADS_DIR: v.pipe(
		v.optional(v.string()),
		secretMeta({
			scope: "shared",
			sensitive: false,
			description:
				"Optional override for LocalStorageLive uploads dir. Defaults to <cwd>/public/uploads.",
		}),
	),

	// Jobs (Cloudflare Queues)
	CLOUDFLARE_QUEUE_URL: v.pipe(
		v.optional(v.string()),
		secretMeta({ scope: ["worker"], sensitive: false, description: "Cloudflare Queue URL" }),
	),
	CLOUDFLARE_QUEUE_TOKEN: v.pipe(
		v.optional(v.string()),
		secretMeta({
			scope: ["worker"],
			sensitive: true,
			description: "Cloudflare Queue access token",
		}),
	),
	SMTP_URL: v.pipe(
		v.optional(v.string()),
		secretMeta({
			scope: ["web", "worker"],
			sensitive: false,
			description:
				"SMTP connection URL (smtp://host:port). Set by kickoff --email to target local Mailpit; routes mail through SmtpEmailLive ahead of Resend.",
		}),
	),
	S3_ENDPOINT: v.pipe(
		v.optional(v.string()),
		secretMeta({
			scope: ["web", "worker", "cms"],
			sensitive: false,
			description:
				"S3-compatible endpoint (e.g. MinIO http://localhost:9000); selects path-style S3 storage",
		}),
	),
	REDIS_URL: v.pipe(
		v.optional(v.string()),
		secretMeta({
			scope: ["web", "worker"],
			sensitive: true,
			description:
				"Redis connection URL for the BullMQ jobs queue (producer enqueues, worker consumes). Unset = inline jobs",
		}),
	),
	NEXT_PUBLIC_SENTRY_DSN: v.pipe(
		v.optional(v.string()),
		secretMeta({
			scope: ["web"],
			sensitive: false,
			description:
				"Sentry DSN for browser + server exception capture. Public by design; unset disables Sentry",
		}),
	),
	PAYLOAD_SECRET: v.pipe(
		v.optional(v.string()),
		secretMeta({
			scope: ["cms"],
			sensitive: true,
			description: "Payload CMS encryption/signing secret (min 32 chars)",
		}),
	),
	PAYLOAD_PUBLIC_SERVER_URL: v.pipe(
		v.optional(v.string()),
		secretMeta({
			scope: ["cms"],
			sensitive: false,
			description: "Public base URL of the Payload CMS app (e.g. http://localhost:3002)",
		}),
	),
	CMS_URL: v.pipe(
		v.optional(v.string()),
		secretMeta({
			scope: ["web"],
			sensitive: false,
			description:
				"Base URL of the Payload CMS for server-side content fetches (e.g. http://localhost:3002). Unset = web uses fallbacks",
		}),
	),
});

export const envSchema = v.intersect([coreSchema, integratedSchema]);

export type Env = v.InferOutput<typeof envSchema>;
export type CoreEnv = v.InferOutput<typeof coreSchema>;

export function parseEnv(raw: Record<string, string | undefined> = process.env): Env {
	const result = v.safeParse(envSchema, raw);
	if (!result.success) {
		const issues = v.flatten(result.issues);
		console.error("\n╔══════════════════════════════════════════╗");
		console.error("║   Invalid environment variables          ║");
		console.error("╚══════════════════════════════════════════╝\n");
		for (const [key, errors] of Object.entries(issues.nested || {})) {
			const messages = (errors as string[]) || [];
			console.error(`  ${key}`);
			for (const msg of messages) {
				console.error(`    → ${msg}`);
			}
			// Provide actionable hints for core vars
			if (key === "DATABASE_URL") {
				console.error("    Fix: Set DATABASE_URL=postgresql://user:pass@localhost:5432/dbname");
			} else if (key === "BETTER_AUTH_SECRET") {
				console.error("    Fix: Set BETTER_AUTH_SECRET to a random string (min 32 chars)");
				console.error("    Tip: Run 'openssl rand -base64 48' to generate one");
			} else if (key === "BETTER_AUTH_URL") {
				console.error("    Fix: Set BETTER_AUTH_URL=http://localhost:3000");
			}
			console.error("");
		}
		console.error("  Run 'bun run kickoff' to generate a valid .env automatically.\n");
		throw new Error("Invalid environment variables");
	}
	warnOnPlaceholders(result.output);
	return result.output;
}

const PLACEHOLDER_PREFIX = "changeme-";

/**
 * True when a value looks like a generated `.env.example` placeholder (e.g.
 * `changeme-resend_api_key`). Placeholders must never count as a real configured value.
 */
export function isPlaceholderValue(value: string | undefined): boolean {
	return typeof value === "string" && value.startsWith(PLACEHOLDER_PREFIX);
}

/**
 * A value is "active" only when it is set, non-empty, and not a generated placeholder.
 * Every provider factory gates on this so that copying `.env.example` into `.env` for Core
 * mode never accidentally activates an integration's production layer.
 */
export function isActiveValue(value: string | undefined): value is string {
	return value !== undefined && value !== "" && !isPlaceholderValue(value);
}

/** First active value among the candidates, or undefined when none qualify. */
export function firstActiveValue(...values: Array<string | undefined>): string | undefined {
	return values.find(isActiveValue);
}

function warnOnPlaceholders(env: Env): void {
	const placeholders = Object.entries(env)
		.filter(([, value]) => isPlaceholderValue(value))
		.map(([key]) => key);
	if (placeholders.length > 0) {
		console.warn(
			`⚠ Ignoring placeholder value(s) for ${placeholders.join(", ")} — these look like '.env.example' placeholders and will NOT activate their integrations. Set real values or remove them.`,
		);
	}
}

export function isIntegrationEnabled(
	key: keyof v.InferOutput<typeof integratedSchema>,
	env: Env,
): boolean {
	return isActiveValue(env[key]);
}
