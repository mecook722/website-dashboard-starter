import { expect, test } from "@playwright/test";

test.describe("Admin Access Control", () => {
	test("unauthenticated admin redirects to login", async ({ page }) => {
		// The admin app (port 3001) has no auth UI of its own; the guard sends
		// unauthenticated users to the main app's login (BETTER_AUTH_URL → :3000).
		await page.goto("http://localhost:3001/");
		await expect(page).toHaveURL(/\/login/);
	});
});
