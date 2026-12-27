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
