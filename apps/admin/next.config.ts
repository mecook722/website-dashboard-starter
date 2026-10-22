import type { NextConfig } from "next";

const nextConfig: NextConfig = {
	transpilePackages: ["@repo/ui", "@repo/auth", "@repo/config", "@repo/copy"],
};

export default nextConfig;
