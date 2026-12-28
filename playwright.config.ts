import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "e2e",
  // Service workers would take requests past page.route (the tests block or fake OpenFreeMap);
  // the update flow is covered by src/pwa-update.test.ts and the release checklist.
  use: { baseURL: "http://localhost:4173/f1t/", serviceWorkers: "block" },
  projects: [
    { name: "phone", use: { ...devices["Pixel 7"] } },
    {
      name: "desktop",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 900 } },
    },
  ],
  webServer: {
    command: "bun --bun vite preview --port 4173 --strictPort",
    url: "http://localhost:4173/f1t/",
    reuseExistingServer: false,
  },
});
