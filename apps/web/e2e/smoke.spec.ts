import { expect, test } from "@playwright/test";

test("the front page points to the app", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "Go off script." })).toBeVisible();
  await expect(page.getByText("App Store")).toBeVisible();
  await expect(page.getByText("Google Play")).toBeVisible();
});
