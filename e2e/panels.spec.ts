import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, test } from "./test";

const axe = async (page: Page) => {
  await page.evaluate(
    () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
  );
  await page.waitForFunction(() =>
    document.getAnimations().every((a) => a.playState !== "running"),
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
