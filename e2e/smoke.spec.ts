import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, test } from "./test";

const errorsOf = (page: Page) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  return errors;
};

/** Run axe once CSS transitions (sheet slide/fade) have finished, so colours are measured at rest. */
const axe = async (page: Page) => {
  // Let style changes start their transitions, then wait for them to finish.
  await page.evaluate(
    () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
  );
  await page.waitForFunction(() =>
    document.getAnimations().every((a) => a.playState !== "running"),
  );
  return (await new AxeBuilder({ page }).analyze()).violations.map((v) => `${v.id}: ${v.help}`);
};

test("landing renders and passes axe in light and dark", async ({ page }) => {
  const errors = errorsOf(page);
  await page.goto("./");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/DROP\s*\.FIT/);
  await expect(page.getByRole("button", { name: "Choose files" })).toBeVisible();
  expect(await axe(page)).toEqual([]);
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(page.locator("html")).toHaveClass(/dark/);
  expect(await axe(page)).toEqual([]);
  expect(errors).toEqual([]);
});

test("settings: theme, language, persistence across reload", async ({ page }, info) => {
  const errors = errorsOf(page);
  await page.goto("./");
  await page.getByRole("button", { name: "Settings" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog).toHaveAttribute(
    "data-side",
    info.project.name === "phone" ? "bottom" : "right",
  );
  expect(await axe(page)).toEqual([]);
  await dialog.getByRole("button", { name: "Dark" }).click();
  await dialog.getByRole("button", { name: "ไทย" }).click();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await expect(page.locator("html")).toHaveAttribute("lang", "th");
  await page.reload();
  // pre-paint script applies the saved theme before React mounts
  await expect(page.locator("html")).toHaveClass(/dark/);
  await expect(page.getByRole("button", { name: "เลือกไฟล์" })).toBeVisible();
  expect(errors).toEqual([]);
});

test("landing screenshot", async ({ page }) => {
  await page.goto("./");
  await expect(page.getByRole("button", { name: "Choose files" })).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await expect(page).toHaveScreenshot("landing.png", { animations: "disabled" });
});
