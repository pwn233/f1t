import { describe, expect, it, vi } from "vitest";
import { reloadOnUpdate } from "./pwa-update";

function fakeSw(controlled: boolean) {
  const target = new EventTarget();
  return Object.assign(target, {
    controller: controlled ? {} : null,
  }) as unknown as ServiceWorkerContainer;
}

describe("reloadOnUpdate", () => {
  it("reloads once when a new version takes over a page it already controlled", () => {
    const sw = fakeSw(true);
    const reload = vi.fn();
    reloadOnUpdate(sw, reload);
    sw.dispatchEvent(new Event("controllerchange"));
    sw.dispatchEvent(new Event("controllerchange"));
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("on a first visit, ignores the first takeover but reloads for a later update", () => {
    const sw = fakeSw(false);
    const reload = vi.fn();
    reloadOnUpdate(sw, reload);
    sw.dispatchEvent(new Event("controllerchange")); // the first worker claims the page
    expect(reload).not.toHaveBeenCalled();
    sw.dispatchEvent(new Event("controllerchange")); // a new version takes over
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("doesn't reload on the very first install", () => {
    const sw = fakeSw(false);
    const reload = vi.fn();
    reloadOnUpdate(sw, reload);
    sw.dispatchEvent(new Event("controllerchange"));
    expect(reload).not.toHaveBeenCalled();
  });
});
