import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("renders the panel grid and passes axe", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("./");
  await expect(page.getByRole("heading", { name: "f1t" })).toBeVisible();
  await expect(page.getByText(/Distance 47.14 km/)).toBeVisible();
  await expect(page.getByRole("region", { name: "Route map" })).toBeVisible();
  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations.map((v) => v.id)).toEqual([]);
  expect(errors).toEqual([]);
});

test("screenshot baseline is stable", async ({ page }) => {
  await page.goto("./");
  await expect(page.getByText(/Distance 47.14 km/)).toBeVisible();
  await expect(page).toHaveScreenshot("viewer.png", { animations: "disabled" });
});
