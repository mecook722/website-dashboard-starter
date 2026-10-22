import { expect, test } from "@playwright/test";

// Proves the Payload admin actually boots against a real Postgres — Payload
// auto-pushes its schema (in the isolated `payload` schema) on first dev boot.
// On a fresh DB it renders the "create first user" screen; either way the admin
// shows a password field, which is what we assert.
test("Payload CMS admin boots", async ({ page }) => {
	await page.goto("http://localhost:3002/admin");
	await expect(page.locator('input[type="password"]').first()).toBeVisible({ timeout: 30_000 });
});
