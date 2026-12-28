// Every spec imports `test` from here: OpenFreeMap is blocked unless a spec routes it itself
// (later routes take precedence), so CI never depends on a third-party server.
import { test as base } from "@playwright/test";

export { expect } from "@playwright/test";
export const test = base.extend({
  page: async ({ page }, provide) => {
    await page.route("https://tiles.openfreemap.org/**", (route) => route.abort());
    await provide(page);
  },
});
