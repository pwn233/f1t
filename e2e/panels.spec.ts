import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, test } from "./test";

const axe = async (page: Page) => {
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

const open = async (page: Page, ...names: string[]) => {
  await page.goto("./");
  await page.getByTestId("file-input").setInputFiles(names.map((n) => `fixtures/${n}`));
  await expect(page.locator("canvas").first()).toBeVisible();
};

const panel = (page: Page, name: string) => page.getByRole("region", { name, exact: true });

test("a ride draws seven charts with one shared cursor, scrubbed from the keyboard", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await open(page, "ride.fit");
  await expect(page.getByRole("slider")).toHaveCount(7);
  await expect(page.locator(".uplot")).toHaveCount(7);

  const speed = page.getByRole("slider", { name: /^Speed\./ });
  await speed.focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await expect(speed).toHaveAttribute("aria-valuetext", /km, A \d+\.\d km\/h$/);
  // The other charts follow the same cursor.
  await expect(panel(page, "Heart rate").getByText(/\d+ bpm$/)).toBeVisible();
  await expect(page.getByRole("slider", { name: /^Elevation\./ })).toHaveAttribute(
    "aria-valuetext",
    /A -?\d+ m$/,
  );

  expect(await axe(page)).toEqual([]);
  await page.emulateMedia({ colorScheme: "dark" });
  expect(await axe(page)).toEqual([]);
  expect(errors).toEqual([]);
});

test("a run shows pace and placeholders for metrics it lacks", async ({ page }) => {
  await open(page, "run.fit");
  await expect(page.getByRole("slider", { name: /^Pace\./ })).toBeVisible();
  await expect(panel(page, "Power").getByText("No power data in this file")).toBeVisible();
  await expect(panel(page, "Summary").getByText("Avg pace")).toBeVisible();
});

test("compare overlays two files and names the one lacking a metric", async ({ page }) => {
  await open(page, "ride.fit", "indoor.fit");
  await expect(panel(page, "Grade").getByText("B: no grade")).toBeVisible();
  await expect(panel(page, "Summary").getByRole("table")).toBeVisible();
  expect(await axe(page)).toEqual([]);
});

test("compare crops files longer than the Baseline and shows Δ", async ({ page }) => {
  await open(page, "big-endian.fit", "ride.fit");
  await expect(
    panel(page, "Speed").getByText("B cropped: 6.29 km beyond the primary file not shown"),
  ).toBeVisible();
  await expect(panel(page, "Summary").getByText("Δ +6.29")).toBeVisible();
  expect(await axe(page)).toEqual([]);
});

// Tailwind 4 resets buttons to `cursor: default`; on desktop anything clickable shows a hand.
test("clickable controls show a pointer cursor on desktop", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "cursors are a mouse affordance");
  await page.goto("./");
  const cursors = () =>
    page.evaluate(() =>
      [
        ...document.querySelectorAll<HTMLElement>(
          'button, [role="button"], [role="menuitem"], summary, select',
        ),
      ]
        .filter(
          (el) =>
            el.getClientRects().length &&
            !el.matches(":disabled, [aria-disabled='true'], [data-disabled], .drag-handle"),
        )
        .filter((el) => !el.closest(".maplibregl-map")) // MapLibre styles its own controls
        .map(
          (el) =>
            `${getComputedStyle(el).cursor} ${el.getAttribute("aria-label") ?? el.textContent?.trim().slice(0, 24)}`,
        )
        .filter((s) => !s.startsWith("pointer ")),
    );
  expect(await cursors()).toEqual([]); // Landing
  await page.getByTestId("file-input").setInputFiles(["fixtures/ride.fit"]);
  await expect(page.locator("canvas").first()).toBeVisible();
  expect(await cursors()).toEqual([]); // Viewer: File card, toggle, Details sections
  await page.getByRole("button", { name: "Actions for Summary" }).click();
  await expect(page.getByRole("menuitem").first()).toBeVisible();
  expect(await cursors()).toEqual([]); // panel menu
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Settings" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  expect(await cursors()).toEqual([]); // Settings sheet
});

// Tooltips (SPEC §8): Base UI tooltips on desktop, no native title attributes anywhere.
test("icon controls show a tooltip on hover on desktop, and nothing uses title", async ({
  page,
}, info) => {
  test.skip(info.project.name !== "desktop", "tooltips are a desktop extra");
  await open(page, "ride.fit");
  expect(
    await page.locator("[title]").evaluateAll((els) => els.map((e) => e.outerHTML.slice(0, 80))),
  ).toEqual([]);
  await page.getByRole("button", { name: "Change" }).hover();
  await expect(page.getByText("Change", { exact: true }).last()).toBeVisible();
  await page.getByRole("button", { name: "Settings" }).hover();
  await expect(page.locator('[role="tooltip"], [data-side]').getByText("Settings")).toBeVisible();
});
