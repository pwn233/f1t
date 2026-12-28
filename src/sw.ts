/// <reference lib="webworker" />
// Service worker (vite-plugin-pwa injectManifest): precaches the app shell, fonts and assets
// (including the lazy MapLibre chunk and worker), and keeps a bounded runtime cache of the
// OpenFreeMap basemap so maps degrade gracefully offline (SPEC §5).
import { CacheableResponsePlugin } from "workbox-cacheable-response";
import { clientsClaim } from "workbox-core";
import { ExpirationPlugin } from "workbox-expiration";
import { cleanupOutdatedCaches, precacheAndRoute } from "workbox-precaching";
import { registerRoute } from "workbox-routing";
import { CacheFirst, StaleWhileRevalidate } from "workbox-strategies";

declare const self: ServiceWorkerGlobalScope & {
  __WB_MANIFEST: Array<{ url: string; revision: string | null }>;
};

// A new version takes over as soon as it has installed, not when every tab has closed; the page
// reloads into it (src/pwa-update.ts). Without this, v0.2.0 stayed hidden behind v0.1.0.
void self.skipWaiting();
clientsClaim();

cleanupOutdatedCaches();
precacheAndRoute(self.__WB_MANIFEST);

const TILES = "https://tiles.openfreemap.org";
const ok = new CacheableResponsePlugin({ statuses: [0, 200] });

// Styles and TileJSON: refresh in the background, serve the last copy offline.
registerRoute(
  ({ url }) =>
    url.origin === TILES && (url.pathname.startsWith("/styles/") || !/\.\w+$/.test(url.pathname)),
  new StaleWhileRevalidate({
    cacheName: "f1t:map-styles",
    plugins: [ok, new ExpirationPlugin({ maxEntries: 20, maxAgeSeconds: 30 * 24 * 3600 })],
  }),
);

// Tiles, sprites and glyphs from earlier views only; bounded by count and age.
registerRoute(
  ({ url }) => url.origin === TILES,
  new CacheFirst({
    cacheName: "f1t:map-tiles",
    plugins: [
      ok,
      new ExpirationPlugin({
        maxEntries: 1500,
        maxAgeSeconds: 14 * 24 * 3600,
        purgeOnQuotaError: true,
      }),
    ],
  }),
);

self.addEventListener("message", (event) => {
  if (event.data?.type === "SKIP_WAITING") void self.skipWaiting();
});

// Share target (SPEC §10): files shared to the installed app arrive as a POST; keep them in a
// cache and hand over to the page, which opens them like dropped files.
const SHARED_CACHE = "f1t:shared"; // also in src/files/incoming.ts
self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== "POST" || !url.pathname.endsWith("/share")) return;
  event.respondWith(
    (async () => {
      const form = await event.request.formData();
      const files = form.getAll("files").filter((f): f is File => f instanceof File);
      const cache = await caches.open(SHARED_CACHE);
      await Promise.all(
        files.map((f, i) =>
          cache.put(
            new Request(`${self.registration.scope}__shared/${i}`),
            new Response(f, { headers: { "x-file-name": encodeURIComponent(f.name) } }),
          ),
        ),
      );
      return Response.redirect(`${self.registration.scope}?shared=${files.length}`, 303);
    })(),
  );
});
