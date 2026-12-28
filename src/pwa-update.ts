// App updates (SPEC §10): the service worker takes over as soon as a new version has installed
// (src/sw.ts); the page then reloads once so it runs the new code. Open files and the Layout come
// back from storage. The first worker to take charge (a first visit) doesn't reload the page.
export function reloadOnUpdate(sw: ServiceWorkerContainer, reload: () => void) {
  let controlled = !!sw.controller;
  let done = false;
  sw.addEventListener("controllerchange", () => {
    // A takeover only means a new version when another worker was already in charge.
    if (controlled && !done) {
      done = true;
      reload();
    }
    controlled = true;
  });
}
