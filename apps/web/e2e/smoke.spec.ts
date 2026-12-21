import { expect, test } from "@playwright/test";

test("the front page points to the app", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "Go off script." })).toBeVisible();
  await expect(page.getByText("App Store")).toBeVisible();
  await expect(page.getByText("Google Play")).toBeVisible();
});

test("the Leeds tile opens the Leeds town page", async ({ page }) => {
  await page.goto("/");
  const tiles = page.getByRole("region", { name: "What’s on near you" }).getByRole("list").first();
  await expect(tiles.getByRole("link", { name: /^Leeds/ })).toHaveAttribute("href", "/whats-on/leeds");
  await expect(page.getByRole("navigation", { name: "All towns" }).getByRole("link")).toHaveCount(35);
});
