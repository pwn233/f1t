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
    document
      .getAnimations()
      // Endless ones (loading shimmer) never finish: only wait for transitions that end.
      .every((a) => a.playState !== "running" || a.effect?.getTiming().iterations === Infinity),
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
    "data-form",
    info.project.name === "phone" ? "drawer" : "dialog",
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

// Reduced motion (SPEC §9): drawers and dialogs fade without sliding or scaling.
test("reduced motion: Settings opens with a fade only", async ({ page }) => {
  await page.emulateMedia({
    reducedMotion: process.env.MOTION === "full" ? "no-preference" : "reduce",
  });
  await page.goto("./");
  await page.getByRole("button", { name: "Settings" }).click();
  // What the popup animates: with reduced motion, opacity only (no slide, no scale).
  const popup = page.locator('[data-slot="modal-content"]');
  await expect(popup).toBeVisible();
  const animated = await popup.evaluate((el) => getComputedStyle(el).transitionProperty);
  expect(animated).toMatch(/opacity/);
  expect(animated).not.toMatch(/scale|translate|transform/);
});
