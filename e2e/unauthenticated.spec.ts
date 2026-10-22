import { expect, test } from "@playwright/test";

test.describe("Unauthenticated Access", () => {
	test("dashboard redirects to login when not authenticated", async ({ page }) => {
		await page.goto("/dashboard");
		await expect(page).toHaveURL(/login/);
	});

	test("landing page is accessible without auth", async ({ page }) => {
		await page.goto("/");
		await expect(page.getByText("Welcome")).toBeVisible();
	});
});
