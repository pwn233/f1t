import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, test } from "./test";

// Tests never reach OpenFreeMap: the style is served locally (a plain background), and tiles,
// sprites and glyphs are refused, so CI doesn't depend on a third-party server.
const STYLE = {
  version: 8,
  sources: {},
  layers: [{ id: "bg", type: "background", paint: { "background-color": "#eeeeee" } }],
};

const basemap = (page: Page, mode: "stub" | "offline") =>
  page.route("https://tiles.openfreemap.org/**", (route) =>
    mode === "stub" && route.request().url().includes("/styles/")
      ? route.fulfill({ json: STYLE })
      : route.abort(),
  );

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
};
const mapPanel = (page: Page) => page.getByRole("region", { name: "Route map", exact: true });

test("desktop: the map loads in place with controls and a full-screen view with a scrub strip", async ({
  page,
}, info) => {
  test.skip(info.project.name !== "desktop", "desktop layout");
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await basemap(page, "stub");
  await open(page, "ride.fit");
  const map = mapPanel(page).getByTestId("maplibre");
  await expect(map).toHaveAttribute("data-ready", "true");
  await expect(mapPanel(page).locator("canvas.maplibregl-canvas")).toBeVisible();
  for (const name of ["Zoom in", "Zoom out", "Fit to tracks", "Start and finish markers"])
    await expect(mapPanel(page).getByRole("button", { name })).toBeVisible();
  expect(await axe(page)).toEqual([]);

  await mapPanel(page).getByRole("button", { name: "Full screen" }).click();
  const drawer = page.getByRole("dialog");
  await expect(drawer.getByTestId("maplibre")).toHaveAttribute("data-ready", "true");
  const strip = drawer.getByRole("slider", { name: "Position along the route" });
  await strip.fill("4");
  await expect(drawer.getByText(/^4\.00 km$/)).toBeVisible();
  // The charts behind follow the map's cursor.
  await expect(page.locator('[role=slider][aria-label^="Speed."]')).toHaveAttribute(
    "aria-valuetext",
    /^4 km, A/,
  );
  expect(await axe(page)).toEqual([]);
  expect(errors).toEqual([]);
});

test("touch: a static preview that opens the full-screen map drawer", async ({ page }, info) => {
  test.skip(info.project.name !== "phone", "touch layout");
  await basemap(page, "stub");
  await open(page, "ride.fit");
  await mapPanel(page).scrollIntoViewIfNeeded();
  await expect(mapPanel(page).getByTestId("maplibre")).toHaveAttribute("data-ready", "true");
  await expect(mapPanel(page).getByRole("button", { name: "Zoom in" })).toHaveCount(0);
  await mapPanel(page).getByRole("button", { name: "Open the route map" }).click();
  const drawer = page.getByRole("dialog");
  await expect(drawer).toHaveAttribute("data-form", "drawer");
  await expect(drawer.getByRole("button", { name: "Zoom in" })).toBeVisible();
  expect(await axe(page)).toEqual([]);
});

test("offline: tracks on a blank background with a note", async ({ page }) => {
  await basemap(page, "offline");
  await open(page, "ride.fit");
  await mapPanel(page).scrollIntoViewIfNeeded();
  await expect(mapPanel(page).getByText("Map background unavailable offline")).toBeVisible();
  await expect(mapPanel(page).getByTestId("maplibre")).toHaveAttribute("data-ready", "true");
});

test("no WebGL2: tracks drawn as SVG with a note", async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      type: string,
      ...rest: unknown[]
    ) {
      return type === "webgl2"
        ? null
        : (original as (...a: unknown[]) => unknown).call(this, type, ...rest);
    } as typeof original;
  });
  await basemap(page, "offline");
  await open(page, "ride.fit");
  await mapPanel(page).scrollIntoViewIfNeeded();
  await expect(
    mapPanel(page).getByRole("img", { name: "Map background unavailable on this device" }),
  ).toBeVisible();
});
