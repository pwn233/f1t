/// <reference types="vitest/config" />
import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath, URL } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";

const pkg = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf-8")) as {
  version: string;
};

function buildSha(): string {
  if (process.env.GITHUB_SHA) return process.env.GITHUB_SHA.slice(0, 7);
  try {
    return execSync("git rev-parse --short HEAD").toString().trim();
  } catch {
    return "local";
  }
}

export default defineConfig({
  base: "/f1t/",
  build: { manifest: true },
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
    __BUILD_SHA__: JSON.stringify(buildSha()),
  },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      strategies: "injectManifest",
      srcDir: "src",
      filename: "sw.ts",
      registerType: "autoUpdate",
      injectRegister: "script-defer",
      injectManifest: { globPatterns: ["**/*.{js,css,html,woff2,svg,png,fit}"] },
      manifest: {
        name: "f1t",
        short_name: "f1t",
        description: "Open .fit activity files in your browser. Nothing is uploaded.",
        theme_color: "#1c1b19",
        background_color: "#f7f6f2",
        display: "standalone",
        // "Open with f1t" (Chromium desktop) and sharing .fit files to the installed app (SPEC §10).
        file_handlers: [
          {
            action: "/f1t/",
            accept: { "application/vnd.ant.fit": [".fit"], "application/octet-stream": [".fit"] },
          },
        ],
        launch_handler: { client_mode: ["focus-existing", "auto"] },
        share_target: {
          action: "/f1t/share",
          method: "POST",
          enctype: "multipart/form-data",
          params: { files: [{ name: "files", accept: [".fit", "application/octet-stream"] }] },
        },
        icons: [
          { src: "pwa-192.png", sizes: "192x192", type: "image/png" },
          { src: "pwa-512.png", sizes: "512x512", type: "image/png" },
          { src: "pwa-512-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
      devOptions: { enabled: false },
    }),
  ],
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: {
    environment: "happy-dom",
    pool: "threads",
    include: ["src/**/*.test.{ts,tsx}"],
    setupFiles: ["src/test/setup.ts"],
    coverage: {
      provider: "istanbul",
      include: ["src/**/*.{ts,tsx}"],
      exclude: [
        "src/**/*.test.{ts,tsx}",
        "src/test/**",
        "src/fit/testing/**",
        "src/fit/decode.worker.ts",
        "src/main.tsx",
        "src/sw.ts",
      ],
      thresholds: { lines: 80, functions: 80, branches: 80, statements: 80 },
    },
  },
});
