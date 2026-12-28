import { cleanup } from "@testing-library/react";
import { afterEach, vi } from "vitest";

/** Controllable matchMedia: tests flip queries with setMedia(). */
const media = new Map<string, boolean>();
const listeners = new Set<() => void>();

export function setMedia(query: string, matches: boolean): void {
  media.set(query, matches);
  listeners.forEach((l) => l());
}

vi.stubGlobal("matchMedia", (query: string) => ({
  get matches() {
    return media.get(query) ?? false;
  },
  media: query,
  onchange: null,
  addEventListener: (_: string, l: () => void) => listeners.add(l),
  removeEventListener: (_: string, l: () => void) => listeners.delete(l),
  addListener: () => {},
  removeListener: () => {},
  dispatchEvent: () => false,
}));

afterEach(() => {
  cleanup();
  media.clear();
  localStorage.clear();
  document.documentElement.className = "";
  document.documentElement.lang = "en";
});

// Open files: in-process decoding, a fresh fake IndexedDB per test, toasts captured.
import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { beforeEach } from "vitest";
import { decodeFit } from "@/fit/decode";
import { createIdbStorage } from "@/files/storage";
import { configureFiles, useFiles } from "@/store/files";

export const notices = vi.fn();
let ids = 0;

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
  notices.mockReset();
  ids = 0;
  configureFiles({
    decode: decodeFit,
    storage: createIdbStorage(),
    notify: notices,
    newId: () => `f${++ids}`,
  });
  useFiles.getState().reset();
});
