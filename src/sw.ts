/// <reference lib="webworker" />
// Service worker (vite-plugin-pwa injectManifest): precaches the app shell, fonts and assets
// (including the lazy MapLibre chunk and worker), and keeps a bounded runtime cache of the
// OpenFreeMap basemap so maps degrade gracefully offline (SPEC §5).
import { CacheableResponsePlugin } from "workbox-cacheable-response";
import { ExpirationPlugin } from "workbox-expiration";
import { cleanupOutdatedCaches, precacheAndRoute } from "workbox-precaching";
import { registerRoute } from "workbox-routing";
import { CacheFirst, StaleWhileRevalidate } from "workbox-strategies";

declare const self: ServiceWorkerGlobalScope & {
  __WB_MANIFEST: Array<{ url: string; revision: string | null }>;
};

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
