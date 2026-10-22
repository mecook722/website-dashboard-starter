import type { NextConfig } from "next";

const nextConfig: NextConfig = {
	transpilePackages: [
		"@repo/auth",
		"@repo/db",
		"@repo/ui",
		"@repo/config",
		"@repo/analytics",
		"@repo/flags",
		"@repo/observability",
		"@repo/email",
		"@repo/storage",
		"@repo/jobs",
		"@repo/types",
		"@repo/copy",
	],
};

export default nextConfig;
