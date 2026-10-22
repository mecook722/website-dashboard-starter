import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
	testDir: "./e2e",
	fullyParallel: true,
	forbidOnly: !!process.env.CI,
	retries: process.env.CI ? 2 : 0,
	workers: process.env.CI ? 1 : undefined,
	reporter: "html",
	use: {
		baseURL: "http://localhost:3000",
		trace: "on-first-retry",
	},
	projects: [
		{
			name: "chromium",
			use: { ...devices["Desktop Chrome"] },
		},
	],
	webServer: [
		{
			command: "bun run --filter @repo/web dev",
			url: "http://localhost:3000",
			reuseExistingServer: !process.env.CI,
		},
		{
			command: "bun run --filter @repo/admin dev",
			url: "http://localhost:3001",
			reuseExistingServer: !process.env.CI,
		},
		{
			// Payload pushes its schema to Postgres on first dev boot, so give it a
			// generous startup window. Needs PAYLOAD_SECRET + DATABASE_URL in the env.
			command: "bun run --filter @repo/cms dev",
			url: "http://localhost:3002/admin",
			reuseExistingServer: !process.env.CI,
			timeout: 180_000,
		},
	],
});
