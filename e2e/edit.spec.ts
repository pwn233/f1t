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

const open = async (page: Page) => {
  await page.goto("./");
  await page.getByTestId("file-input").setInputFiles(["fixtures/ride.fit"]);
  await expect(page.locator("canvas").first()).toBeVisible();
};
const item = (page: Page, id: string) => page.locator(`[data-panel="${id}"]`);
/** A panel's top within the grid. */
/** Wait until react-grid-layout's move transitions have finished. */
const settled = (page: Page) =>
  page.waitForFunction(() =>
    document
      .getAnimations()
      // Endless ones (loading shimmer) never finish: only wait for transitions that end.
      .every((a) => a.playState !== "running" || a.effect?.getTiming().iterations === Infinity),
  );
const top = async (page: Page, id: string) =>
  Math.round(
    (await item(page, id).boundingBox())!.y -
      (await page.locator(".react-grid-layout").boundingBox())!.y,
  );
const panel = (page: Page, name: string) => page.getByRole("region", { name, exact: true });

/** Drag from the centre of `from` by (dx, dy) with a real pointer, in small steps. */
async function drag(
  page: Page,
  from: { x: number; y: number; width: number; height: number },
  dx: number,
  dy: number,
) {
  const x = from.x + from.width / 2;
  const y = from.y + from.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx, y + dy, { steps: 12 });
  await page.mouse.up();
}

const box = async (page: Page, id: string) => {
  const b = (await item(page, id).boundingBox())!;
  const g = (await page.locator(".react-grid-layout").boundingBox())!;
  return { x: Math.round(b.x - g.x), y: Math.round(b.y - g.y) };
};
const near = (a: { x: number; y: number }, b: { x: number; y: number }) =>
  Math.abs(a.x - b.x) <= 2 && Math.abs(a.y - b.y) <= 2;

test("desktop: no Edit mode; drag a handle onto a panel to Swap, resize, keep it, Reset with Undo", async ({
  page,
}, info) => {
  test.skip(info.project.name !== "desktop", "pointer drag on desktop");
  await open(page);
  await expect(page.getByRole("button", { name: "Edit" })).toHaveCount(0);
  expect(await axe(page)).toEqual([]);

  // Resize Speed from its corner grip: its size shows only while resizing.
  const speed = panel(page, "Speed");
  const grip = (await item(page, "speed").locator(".grip").boundingBox())!;
  await page.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2);
  await page.mouse.down();
  await page.mouse.move(grip.x + grip.width / 2, grip.y + 170, { steps: 12 });
  await expect(speed.getByText(/^2×[3-9]$/)).toBeVisible();
  await page.mouse.up();
  await expect(speed.getByText(/^2×\d$/)).toHaveCount(0);
  await settled(page);

  // Drag Heart rate's handle onto Summary: the two Swap places.
  const hrWas = await box(page, "heartRate");
  const summaryWas = await box(page, "summary");
  const target = (await item(page, "summary").boundingBox())!;
  const handle = (await panel(page, "Heart rate").locator(".drag-handle").boundingBox())!;
  await drag(
    page,
    handle,
    target.x + target.width / 2 - (handle.x + handle.width / 2),
    target.y + target.height / 2 - (handle.y + handle.height / 2),
  );
  await settled(page);
  expect(near(await box(page, "heartRate"), summaryWas)).toBe(true);
  const moved = await top(page, "heartRate");
  expect(moved).toBeLessThan(hrWas.y);

  // Saved for this width: still there after a reload.
  await page.reload();
  await expect(page.locator("canvas").first()).toBeVisible();
  await expect
    .poll(async () => Math.abs((await top(page, "heartRate")) - moved))
    .toBeLessThanOrEqual(2);

  // Reset lives in Settings, with Undo.
  await page.getByRole("button", { name: "Settings" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Reset" }).click();
  await page.keyboard.press("Escape");
  await expect(page.getByText("Panel layout reset.")).toBeVisible();
  await expect.poll(() => top(page, "heartRate")).toBeGreaterThan(moved);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect
    .poll(async () => Math.abs((await top(page, "heartRate")) - moved))
    .toBeLessThanOrEqual(2);
});

test("touch: long-press Lifts a panel to Swap; ⋯ hides into the Hidden panels tile", async ({
  page,
}, info) => {
  test.skip(info.project.name !== "phone", "touch layout");
  await open(page);
  await expect(page.getByRole("button", { name: "Edit" })).toHaveCount(0);
  expect(await axe(page)).toEqual([]);

  // A real long-press (CDP touch input): hold Power still, then drag onto Cadence and release.
  const cdp = await page.context().newCDPSession(page);
  const touchAt = (type: string, x: number, y: number) =>
    cdp.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: type === "touchEnd" ? [] : [{ x, y }],
    });
  await item(page, "power").scrollIntoViewIfNeeded();
  const powerWas = await box(page, "power");
  const cadenceWas = await box(page, "cadence");
  const from = (await item(page, "power").boundingBox())!;
  const to = (await item(page, "cadence").boundingBox())!;
  const [x0, y0] = [from.x + from.width / 2, from.y + 14]; // the header: no chart to scrub
  await touchAt("touchStart", x0, y0);
  await page.waitForTimeout(550);
  for (let i = 1; i <= 8; i++)
    await touchAt(
      "touchMove",
      x0 + ((to.x + to.width / 2 - x0) * i) / 8,
      y0 + ((to.y + 14 - y0) * i) / 8,
    );
  await touchAt("touchEnd", 0, 0);
  await settled(page);
  expect(near(await box(page, "power"), cadenceWas)).toBe(true);
  expect(near(await box(page, "cadence"), powerWas)).toBe(true);

  // The ⋯ menu (a drawer on touch) hides; the Hidden panels tile shows it again.
  await panel(page, "Power").getByRole("button", { name: "Actions for Power" }).click();
  const drawer = page.getByRole("dialog");
  await expect(drawer).toHaveAttribute("data-form", "drawer");
  await drawer.getByRole("button", { name: "Hide" }).click();
  await expect(panel(page, "Power")).toHaveCount(0);
  await page.getByRole("button", { name: "Hidden panels (1)" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Show Power" }).click();
  await expect(panel(page, "Power")).toBeVisible();
  await expect(page.getByRole("button", { name: /^Hidden panels/ })).toHaveCount(0);
});
