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

const open = async (page: Page) => {
  await page.goto("./");
  await page.getByTestId("file-input").setInputFiles(["fixtures/ride.fit"]);
  await expect(page.locator("canvas").first()).toBeVisible();
};
const item = (page: Page, id: string) => page.locator(`[data-panel="${id}"]`);
/** A panel's top within the grid (edit chrome above the grid moves the page, not the Layout). */
/** Wait until react-grid-layout's move transitions have finished. */
const settled = (page: Page) =>
  page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running"));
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

test("desktop: drag by the handle, resize from the grip, keep it after reload, Reset with Undo", async ({
  page,
}, info) => {
  test.skip(info.project.name !== "desktop", "pointer drag on desktop");
  await open(page);
  await page.getByRole("button", { name: "Edit" }).click();
  expect(await axe(page)).toEqual([]);

  // Resize Speed from its corner grip: 2×2 grows.
  const speed = panel(page, "Speed");
  await expect(speed.getByText("2×2")).toBeVisible();
  const grip = item(page, "speed").locator(".grip");
  await drag(page, (await grip.boundingBox())!, 0, 170);
  await expect(speed.getByText(/^2×[3-9]$/)).toBeVisible();

  // Drag Heart rate by its handle to the top-left corner: it moves above Summary.
  const before = (await item(page, "heartRate").boundingBox())!;
  const target = (await item(page, "summary").boundingBox())!;
  const handle = (await panel(page, "Heart rate").locator(".drag-handle").boundingBox())!;
  await drag(page, handle, target.x - before.x + 20, target.y - before.y + 10);
  await expect
    .poll(async () => (await item(page, "heartRate").boundingBox())!.y)
    .toBeLessThan(before.y);

  // Saved for this width: still there after a reload.
  await settled(page);
  const moved = await top(page, "heartRate");
  await page.reload();
  await expect(page.locator("canvas").first()).toBeVisible();
  await expect
    .poll(async () => Math.abs((await top(page, "heartRate")) - moved))
    .toBeLessThanOrEqual(2);

  await page.getByRole("button", { name: "Edit" }).click();
  await page.getByRole("toolbar", { name: "Edit" }).getByRole("button", { name: "Reset" }).click();
  await expect(page.getByText("Panel layout reset.")).toBeVisible();
  await expect.poll(() => top(page, "heartRate")).toBeGreaterThan(moved);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect
    .poll(async () => Math.abs((await top(page, "heartRate")) - moved))
    .toBeLessThanOrEqual(2);
});

test("touch: the ⋯ menu moves and hides panels from a bottom drawer; bottom dock", async ({
  page,
}, info) => {
  test.skip(info.project.name !== "phone", "touch layout");
  await open(page);
  await page.getByRole("button", { name: "Edit" }).click();
  const dock = page.getByRole("toolbar", { name: "Edit" });
  await expect(dock.getByRole("button", { name: "Done" })).toBeVisible();
  expect(await axe(page)).toEqual([]);

  await panel(page, "Power").getByRole("button", { name: "Actions for Power" }).click();
  const drawer = page.getByRole("dialog");
  await expect(drawer).toHaveAttribute("data-side", "bottom");
  await drawer.getByRole("button", { name: "Hide" }).click();
  await expect(panel(page, "Power")).toHaveCount(0);
  await dock.getByRole("button", { name: "Hidden (1)" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Show Power" }).click();
  await expect(panel(page, "Power")).toBeVisible();
  await dock.getByRole("button", { name: "Done" }).click();
  await expect(dock).toHaveCount(0);
});
