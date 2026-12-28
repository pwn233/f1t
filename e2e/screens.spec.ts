// Screenshot baselines (SPEC §11): Landing, Viewer with 1 file, 2 compared, the hidden-panels button and the
// Settings sheet, in light and dark, on phone and desktop: 20 images. Baselines are per OS and
// come from Linux CI. The map is track-only (OpenFreeMap is blocked), fonts are self-hosted and
// the clock is fixed.
import type { Page } from "@playwright/test";
import { expect, test } from "./test";

const THEMES = ["light", "dark"] as const;

async function ready(page: Page, withMap = false) {
  await page.mouse.move(0, 0);
  await page.evaluate(() => document.fonts.ready);
  // The map starts after the charts, at an idle moment: wait for it rather than for its absence.
  if (withMap) {
    await expect(page.getByTestId("maplibre").first()).toHaveAttribute("data-ready", "true");
    await expect(page.locator("[data-map-loading]")).toHaveCount(0); // the track-first stand-in has gone
  }
  await page.evaluate(
    () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
  );
  await page.waitForFunction(() =>
    document
      .getAnimations()
      // Endless ones (loading shimmer) never finish: only wait for transitions that end.
      .every((a) => a.playState !== "running" || a.effect?.getTiming().iterations === Infinity),
  );
}

async function open(page: Page, theme: (typeof THEMES)[number], ...files: string[]) {
  await page.clock.setFixedTime(new Date("2026-12-28T03:00:00Z"));
  await page.emulateMedia({ colorScheme: theme });
  await page.goto("./");
  if (files.length) {
    await page.getByTestId("file-input").setInputFiles(files.map((f) => `fixtures/${f}`));
    await expect(page.locator(".uplot").first()).toBeVisible();
  }
}

const shot = (page: Page, name: string) =>
  expect(page).toHaveScreenshot(`${name}.png`, { animations: "disabled", maxDiffPixelRatio: 0.01 });

for (const theme of THEMES) {
  test(`landing (${theme})`, async ({ page }) => {
    await open(page, theme);
    await ready(page);
    await shot(page, `landing-${theme}`);
  });

  test(`viewer, one file (${theme})`, async ({ page }) => {
    await open(page, theme, "ride.fit");
    await ready(page, true);
    await shot(page, `viewer-1-${theme}`);
  });

  test(`viewer, two compared (${theme})`, async ({ page }) => {
    await open(page, theme, "big-endian.fit", "ride.fit");
    await ready(page, true);
    await shot(page, `viewer-2-${theme}`);
  });

  test(`hidden panels button (${theme})`, async ({ page }) => {
    await open(page, theme, "ride.fit");
    await page.getByRole("button", { name: "Actions for Grade" }).click();
    await page
      .getByRole("menuitem", { name: "Hide" })
      .or(page.getByRole("button", { name: "Hide" }))
      .click();
    await expect(page.getByRole("button", { name: "Hidden panels (1)" })).toBeVisible();
    await ready(page, true);
    await shot(page, `hidden-${theme}`);
  });

  test(`settings sheet (${theme})`, async ({ page }) => {
    await open(page, theme);
    await page.getByRole("button", { name: "Settings" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await ready(page);
    await shot(page, `settings-${theme}`);
  });
}
