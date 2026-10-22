import { NextResponse } from "next/server";

interface ServiceStatus {
	name: string;
	key: string;
	enabled: boolean;
	mode: "production" | "fallback";
	detail: string;
}

function checkService(
	name: string,
	envKeys: string[],
	prodLabel: string,
	fallbackLabel: string,
): ServiceStatus {
	const enabled = envKeys.some((key) => {
		const val = process.env[key];
		return val !== undefined && val !== "";
	});

	return {
		name,
		key: envKeys[0],
		enabled,
		mode: enabled ? "production" : "fallback",
		detail: enabled ? prodLabel : fallbackLabel,
	};
}

export function GET() {
	const enabled =
		process.env.DEV_STATUS_ENABLED === "true" ||
		(process.env.NODE_ENV === "development" && process.env.DEV_STATUS_ENABLED !== "false");

	if (!enabled) {
		return NextResponse.json({ error: "Not available" }, { status: 404 });
	}

	const services: ServiceStatus[] = [
		checkService("Database", ["DATABASE_URL"], "PostgreSQL", "Not configured"),
		checkService("Auth", ["BETTER_AUTH_SECRET"], "Better Auth", "Not configured"),
		checkService(
			"Analytics",
			["POSTHOG_KEY", "NEXT_PUBLIC_POSTHOG_KEY"],
			"PostHog",
			"Noop (console)",
		),
		checkService(
			"Feature Flags",
			["POSTHOG_KEY", "NEXT_PUBLIC_POSTHOG_KEY"],
			"PostHog",
			"Static defaults",
		),
		checkService(
			"Observability",
			["POSTHOG_KEY", "NEXT_PUBLIC_POSTHOG_KEY"],
			"PostHog",
			"Console logging",
		),
		checkService("Email", ["RESEND_API_KEY"], "Resend", "Console logging"),
		checkService("Storage", ["R2_ACCOUNT_ID"], "Cloudflare R2", "Local filesystem"),
		checkService("Jobs", ["CLOUDFLARE_QUEUE_URL"], "Cloudflare Queues", "Inline execution"),
	];

	const enabledCount = services.filter((s) => s.enabled).length;

	return NextResponse.json({
		mode: enabledCount <= 2 ? "core" : "integrated",
		enabledCount,
		totalCount: services.length,
		services,
	});
}
