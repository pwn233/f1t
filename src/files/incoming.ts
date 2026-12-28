// Files that reach the app from outside: "Open with f1t" (File Handling API, launchQueue) and
// the share target (handed over by the service worker in a cache). SPEC §10; Chromium only,
// the picker and drag-and-drop stay primary.

const SHARED_CACHE = "f1t:shared"; // also in src/sw.ts

interface LaunchParams {
  files: { getFile(): Promise<File> }[];
}
interface LaunchQueue {
  setConsumer(consumer: (params: LaunchParams) => void): void;
}

/** Calls `onFiles` with files the OS opened with f1t. */
export function listenForLaunchFiles(onFiles: (files: File[]) => void): void {
  const queue = (window as unknown as { launchQueue?: LaunchQueue }).launchQueue;
  queue?.setConsumer(async (params) => {
    const files = await Promise.all(params.files.map((h) => h.getFile()));
    if (files.length) onFiles(files);
  });
}

/** Files shared to the app, if this page load came from the share target; then clears them. */
export async function takeSharedFiles(): Promise<File[]> {
  const url = new URL(location.href);
  if (!url.searchParams.has("shared") || typeof caches === "undefined") return [];
  url.searchParams.delete("shared");
  history.replaceState(null, "", url);
  try {
    const cache = await caches.open(SHARED_CACHE);
    const keys = await cache.keys();
    const files = await Promise.all(
      keys.map(async (req) => {
        const res = (await cache.match(req))!;
        const name = decodeURIComponent(res.headers.get("x-file-name") ?? "shared.fit");
        return new File([await res.blob()], name);
      }),
    );
    await caches.delete(SHARED_CACHE);
    return files;
  } catch {
    return [];
  }
}
