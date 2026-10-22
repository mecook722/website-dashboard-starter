import { expect, test } from "@playwright/test";
import { fetchOtp } from "./helpers";

test.describe("Feedback", () => {
	test("redirects to login when not authenticated", async ({ page }) => {
		await page.goto("/feedback");
		await expect(page).toHaveURL(/login/);
	});

	test("signed-in user submits feedback and sees the success state", async ({ page, request }) => {
		const testUser = {
			name: "Feedback E2E User",
			email: `e2e-feedback-${Date.now()}@test.com`,
			password: "securepassword123",
		};

		// Register, then verify the emailed OTP (required before sign-in is possible).
		await page.goto("/register");
		await page.fill('input[name="name"]', testUser.name);
		await page.fill('input[name="email"]', testUser.email);
		await page.fill('input[name="password"]', testUser.password);
		await page.click('button[type="submit"]');
		await expect(page.locator('input[name="code"]')).toBeVisible({ timeout: 10000 });
		await page.fill('input[name="code"]', await fetchOtp(request, testUser.email));
		await page.click('button[type="submit"]');

		// Verified → signed in → dashboard.
		await expect(page).toHaveURL(/dashboard/, { timeout: 10000 });

		// Go to the feedback page and submit.
		await page.goto("/feedback");
		await expect(page.getByText("Send us feedback")).toBeVisible();
		await page.fill('textarea[name="message"]', "The app is great, thanks!");
		await page.fill('input[name="rating"]', "5");
		await page.click('button[type="submit"]');

		// Success state.
		await expect(page.getByText("Thanks for your feedback")).toBeVisible({ timeout: 10000 });
	});
});
