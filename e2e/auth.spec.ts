import { expect, test } from "@playwright/test";
import { fetchOtp } from "./helpers";

test.describe("Auth Flow", () => {
	const testUser = {
		name: "E2E Test User",
		email: `e2e-${Date.now()}@test.com`,
	};

	test("register + verify → dashboard → logout → OTP sign-in", async ({ page, request }) => {
		// 1. Landing → register
		await page.goto("/");
		await expect(page.getByText("Welcome")).toBeVisible();
		await page.click("text=Get Started");
		await expect(page).toHaveURL(/register/);

		// 2. Register (name + email, no password) — this sends the sign-in OTP
		await page.fill('input[name="name"]', testUser.name);
		await page.fill('input[name="email"]', testUser.email);
		await page.click('button[type="submit"]');

		// 3. Verify step: entering the emailed code both creates the account and signs in
		await expect(page.locator('input[name="code"]')).toBeVisible({ timeout: 10000 });
		await page.fill('input[name="code"]', await fetchOtp(request, testUser.email));
		await page.click('button[type="submit"]');

		// 4. Verified → account created + signed in → dashboard
		await expect(page).toHaveURL(/dashboard/, { timeout: 10000 });
		await expect(page.getByText(`Welcome back, ${testUser.name}`)).toBeVisible();

		// 5. Logout
		await page.getByRole("button", { name: "Open user menu" }).click();
		await page.getByRole("menuitem", { name: "Sign out" }).click();
		await expect(page).toHaveURL("/");

		// 6. Sign back in with OTP (the only sign-in method): email → code
		await page.goto("/login");
		await page.fill('input[name="email"]', testUser.email);
		await page.click('button[type="submit"]'); // "Email me a code"
		await expect(page.locator('input[name="code"]')).toBeVisible({ timeout: 10000 });
		await page.fill('input[name="code"]', await fetchOtp(request, testUser.email));
		await page.click('button[type="submit"]');

		// 7. Back on dashboard
		await expect(page).toHaveURL(/dashboard/, { timeout: 10000 });
		await expect(page.getByText(`Welcome back, ${testUser.name}`)).toBeVisible();
	});
});
