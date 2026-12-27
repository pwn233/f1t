/// <reference lib="webworker" />
// Service worker (vite-plugin-pwa injectManifest): precaches the app shell, fonts and assets.
// Runtime caching for map tiles and the share-target handler arrive with the map and file-opening steps.
import { cleanupOutdatedCaches, precacheAndRoute } from "workbox-precaching";

declare const self: ServiceWorkerGlobalScope & {
  __WB_MANIFEST: Array<{ url: string; revision: string | null }>;
};

cleanupOutdatedCaches();
precacheAndRoute(self.__WB_MANIFEST);

self.addEventListener("message", (event) => {
  if (event.data?.type === "SKIP_WAITING") void self.skipWaiting();
});
