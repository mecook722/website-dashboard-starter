import { isActiveValue, isPlaceholderValue } from "@repo/config";
import { redirect } from "next/navigation";
import { DevDashboard } from "./dashboard";

const activeAny = (...values: Array<string | undefined>): boolean => values.some(isActiveValue);
const activeAll = (...values: Array<string | undefined>): boolean => values.every(isActiveValue);
const placeholderAny = (...values: Array<string | undefined>): boolean =>
	values.some(isPlaceholderValue);

export default function DevPage() {
	// Opt-in: only available when DEV_STATUS_ENABLED=true or in development mode
	const enabled =
		process.env.DEV_STATUS_ENABLED === "true" ||
		(process.env.NODE_ENV === "development" && process.env.DEV_STATUS_ENABLED !== "false");

	if (!enabled) {
		redirect("/");
	}

	const services = [
		{
			name: "Database",
			category: "core" as const,
			enabled: isActiveValue(process.env.DATABASE_URL),
			placeholder: isPlaceholderValue(process.env.DATABASE_URL),
			production: "PostgreSQL",
			fallback: "Not configured",
			detail: process.env.DATABASE_URL
				? maskConnectionString(process.env.DATABASE_URL)
				: "DATABASE_URL not set",
			docLink: "/docs/database.md",
		},
		{
			name: "Authentication",
			category: "core" as const,
			enabled: isActiveValue(process.env.BETTER_AUTH_SECRET),
			placeholder: isPlaceholderValue(process.env.BETTER_AUTH_SECRET),
			production: "Better Auth",
			fallback: "Not configured",
			detail: process.env.BETTER_AUTH_URL || "BETTER_AUTH_URL not set",
			docLink: "/docs/auth.md",
		},
		{
			name: "Analytics",
			category: "integrated" as const,
			enabled: activeAny(process.env.POSTHOG_KEY, process.env.NEXT_PUBLIC_POSTHOG_KEY),
			placeholder: placeholderAny(process.env.POSTHOG_KEY, process.env.NEXT_PUBLIC_POSTHOG_KEY),
			production: "PostHog",
			fallback: "Noop (console logging)",
			detail: process.env.POSTHOG_HOST || process.env.NEXT_PUBLIC_POSTHOG_HOST || "Not configured",
			envVars: ["POSTHOG_KEY", "POSTHOG_HOST"],
			docLink: null,
		},
		{
			name: "Feature Flags",
			category: "integrated" as const,
			enabled: activeAny(process.env.POSTHOG_KEY, process.env.NEXT_PUBLIC_POSTHOG_KEY),
			placeholder: placeholderAny(process.env.POSTHOG_KEY, process.env.NEXT_PUBLIC_POSTHOG_KEY),
			production: "PostHog",
			fallback: "Static defaults",
			detail: isActiveValue(process.env.POSTHOG_KEY)
				? "Using PostHog flags"
				: "All flags use static defaults",
			envVars: ["POSTHOG_KEY"],
			docLink: null,
		},
		{
			name: "Observability",
			category: "integrated" as const,
			enabled: isActiveValue(process.env.POSTHOG_KEY),
			placeholder: isPlaceholderValue(process.env.POSTHOG_KEY),
			production: "PostHog",
			fallback: "Console logging",
			detail: isActiveValue(process.env.POSTHOG_KEY)
				? "Error capture via PostHog"
				: "Errors logged to console",
			envVars: ["POSTHOG_KEY"],
			docLink: null,
		},
		{
			name: "Email",
			category: "integrated" as const,
			enabled: isActiveValue(process.env.RESEND_API_KEY),
			placeholder: isPlaceholderValue(process.env.RESEND_API_KEY),
			production: "Resend",
			fallback: "Console logging",
			detail: isActiveValue(process.env.RESEND_API_KEY)
				? `Sending from ${process.env.EMAIL_FROM || "default"}`
				: "Emails logged to console",
			envVars: ["RESEND_API_KEY", "EMAIL_FROM"],
			localUrl: "http://localhost:8025 (Mailpit UI, if running via Docker)",
			docLink: null,
		},
		{
			name: "Storage",
			category: "integrated" as const,
			enabled: activeAll(
				process.env.R2_ACCOUNT_ID,
				process.env.R2_ACCESS_KEY_ID,
				process.env.R2_SECRET_ACCESS_KEY,
				process.env.R2_BUCKET_NAME,
			),
			placeholder: placeholderAny(
				process.env.R2_ACCOUNT_ID,
				process.env.R2_ACCESS_KEY_ID,
				process.env.R2_SECRET_ACCESS_KEY,
				process.env.R2_BUCKET_NAME,
			),
			production: "Cloudflare R2",
			fallback: "Local filesystem (./uploads/)",
			detail: isActiveValue(process.env.R2_BUCKET_NAME)
				? `Bucket: ${process.env.R2_BUCKET_NAME}`
				: "Files saved to ./uploads/",
			envVars: ["R2_ACCOUNT_ID", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY", "R2_BUCKET_NAME"],
			localUrl: "Run 'wrangler dev' for local R2 via --cloudflare flag",
			docLink: null,
		},
		{
			name: "Jobs & Queues",
			category: "integrated" as const,
			enabled: activeAll(process.env.CLOUDFLARE_QUEUE_URL, process.env.CLOUDFLARE_QUEUE_TOKEN),
			placeholder: placeholderAny(
				process.env.CLOUDFLARE_QUEUE_URL,
				process.env.CLOUDFLARE_QUEUE_TOKEN,
			),
			production: "Cloudflare Queues",
			fallback: "Inline execution",
			detail: isActiveValue(process.env.CLOUDFLARE_QUEUE_URL)
				? "Jobs sent to Cloudflare Queue"
				: "Jobs execute inline (synchronously)",
			envVars: ["CLOUDFLARE_QUEUE_URL", "CLOUDFLARE_QUEUE_TOKEN"],
			docLink: null,
		},
	];

	const coreServices = services.filter((s) => s.category === "core");
	const integratedServices = services.filter((s) => s.category === "integrated");
	const enabledCount = services.filter((s) => s.enabled).length;
	const mode = enabledCount <= 2 ? "Core" : "Integrated";

	// Detect secret provider from the comment the kickoff script appends to .env
	const secretProviderRaw = process.env.npm_lifecycle_script || "";
	// Parse from the .env file comment — format: "# Secret provider used: manual (env: local)"
	const envContent = (() => {
		try {
			const fs = require("node:fs");
			const content = fs.readFileSync(`${process.cwd()}/.env`, "utf-8");
			const match = content.match(/Secret provider used: (\w+) \(env: (\w+)\)/);
			return match ? { provider: match[1], env: match[2] } : null;
		} catch {
			return null;
		}
	})();

	const secretProvider = envContent?.provider || "manual";
	const secretEnv = envContent?.env || "local";

	return (
		<DevDashboard
			services={services}
			coreServices={coreServices}
			integratedServices={integratedServices}
			enabledCount={enabledCount}
			totalCount={services.length}
			mode={mode}
			nodeVersion={process.version}
			secretProvider={secretProvider}
			secretEnv={secretEnv}
		/>
	);
}

function maskConnectionString(url: string): string {
	try {
		const parsed = new URL(url);
		if (parsed.password) {
			parsed.password = "***";
		}
		return parsed.toString();
	} catch {
		return "***";
	}
}

function maskDsn(dsn: string): string {
	return dsn.replace(/\/\/[^@]+@/, "//***@");
}
