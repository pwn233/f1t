// Performance and accessibility checks (SPEC §9) that unit tests can't make.
import AxeBuilder from "@axe-core/playwright";
import { rideOfSeconds } from "../src/fit/testing/fixtures";
import { expect, test } from "./test";

test("panels draw within 0.5 s of opening a 2-hour ride", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "one measurement is enough");
  await page.goto("./");
  // Nobody picks a file in the first second: let the idle-time preload finish, as it would.
  await page.waitForLoadState("networkidle");
  // Timed in the page, from the file input's change to all seven charts in the DOM.
  await page.evaluate(() => {
    const w = window as unknown as { __t0: number; __charts?: number };
    new MutationObserver(() => {
      if (w.__charts === undefined && document.querySelectorAll(".uplot canvas").length >= 7)
        w.__charts = performance.now() - w.__t0;
    }).observe(document.body, { subtree: true, childList: true });
    document
      .querySelector('[data-testid="file-input"]')!
      .addEventListener("change", () => (w.__t0 = performance.now()), { capture: true });
  });
  const buffer = Buffer.from(rideOfSeconds(7200));
  await page
    .getByTestId("file-input")
    .setInputFiles({ name: "two-hours.fit", mimeType: "application/octet-stream", buffer });
  await expect(page.locator(".uplot canvas")).toHaveCount(7);
  const ms = await page.evaluate(() => (window as unknown as { __charts: number }).__charts);
  console.log(
    `2-hour ride: panels drawn in ${Math.round(ms)} ms (target ≤ 500 ms on a mid-range phone)`,
  );
  expect(ms).toBeLessThan(500);
});

test("keyboard only: reach a chart and scrub it, with a visible focus ring", async ({ page }) => {
  await page.goto("./");
  await page.getByTestId("file-input").setInputFiles(["fixtures/ride.fit"]);
  await expect(page.locator(".uplot").first()).toBeVisible();
  // Tab from the top of the page until the Speed chart has focus.
  await page.locator("body").focus();
  const speed = page.getByRole("slider", { name: /^Speed\./ });
  for (let i = 0; i < 40 && !(await speed.evaluate((el) => el === document.activeElement)); i++)
    await page.keyboard.press("Tab");
  await expect(speed).toBeFocused();
  const ring = await speed.evaluate((el) => getComputedStyle(el).boxShadow);
  expect(ring).not.toBe("none");
  await page.keyboard.press("ArrowRight");
  await expect(speed).toHaveAttribute("aria-valuetext", /km, A \d+\.\d km\/h$/);
  // Tabbing past icon buttons opens their tooltips on focus; let the last one finish closing
  // (a tooltip popup sits outside the page landmarks while it fades).
  await expect(page.locator('[data-slot="tooltip"]')).toHaveCount(0);
  const violations = (await new AxeBuilder({ page }).analyze()).violations.map((v) => v.id);
  expect(violations).toEqual([]);
});

test("the sample ride opens from Landing", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("button", { name: "Try a sample ride" }).click();
  await expect(page.getByText("Sample · Sky Lane · 23.5 km")).toBeVisible();
  await expect(page.locator(".uplot")).toHaveCount(7);
});
