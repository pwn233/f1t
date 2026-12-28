import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, test } from "./test";

const errorsOf = (page: Page) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  return errors;
};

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

const open = (page: Page, ...names: string[]) =>
  page.getByTestId("file-input").setInputFiles(names.map((n) => `fixtures/${n}`));

test("open a ride in the Worker, restore it after reload, remove with Undo", async ({ page }) => {
  const errors = errorsOf(page);
  await page.goto("./");
  await open(page, "ride.fit");
  const card = page.getByRole("region", { name: "Open files" });
  await expect(card.getByText("26 Dec · Ride · 8.5 km")).toBeVisible();
  expect(await axe(page)).toEqual([]);

  await page.reload();
  await expect(card.getByText("26 Dec · Ride · 8.5 km")).toBeVisible();

  await card.getByRole("button", { name: "Remove" }).click();
  await expect(page.getByText("Removed ride.fit.")).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  expect(await axe(page)).toEqual([]); // Landing with a toast
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(card.getByText("ride.fit")).toBeVisible();
  expect(errors).toEqual([]);
});

test("compare: expanded File card, row ⚠ and an error toast pass axe in both themes", async ({
  page,
}) => {
  const errors = errorsOf(page);
  await page.goto("./");
  await open(page, "ride.fit", "truncated.fit", "run.fit");
  await expect(
    page.getByText("Not added: run.fit is running, open files are cycling."),
  ).toBeVisible();
  await page.getByRole("button", { name: /[+][0-9] files/ }).click();
  await expect(page.getByText("2 files open")).toBeVisible();
  await expect(page.getByText(/Incomplete file: data ends at/)).toBeVisible();
  expect(await axe(page)).toEqual([]);
  await page.emulateMedia({ colorScheme: "dark" });
  expect(await axe(page)).toEqual([]);
  expect(errors).toEqual([]);
});

test("multisport: pick two rides from the session picker", async ({ page }, info) => {
  await page.goto("./");
  await open(page, "multisport.fit");
  const picker = page.getByRole("dialog");
  await expect(picker).toBeVisible();
  if (info.project.name === "phone") await expect(picker).toHaveAttribute("data-form", "drawer");
  expect(await axe(page)).toEqual([]);
  const boxes = picker.getByRole("checkbox");
  await boxes.nth(0).check();
  await boxes.nth(3).check();
  await picker.getByRole("button", { name: "Add 2 sessions" }).click();
  await page.getByRole("button", { name: /[+][0-9] files/ }).click();
  await expect(page.getByText("multisport.fit · Ride (1/4)")).toBeVisible();
  await expect(page.getByText("multisport.fit · Ride (4/4)")).toBeVisible();
});
