import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { decodeFit } from "@/fit/decode";
import { buildTrack } from "@/map/track";
import { useCursor } from "@/panels/cursor";
import { distanceUnit } from "@/panels/units";
import { loadFixture } from "@/test/fixtures";
import type { MapTrack, RouteMapProps } from "./map-types";

/** Stands in for MapLibre (no WebGL in happy-dom), recording what the component asks of it. */
const fake = vi.hoisted(() => {
  type Handler = (e?: unknown) => void;
  class FakeMap {
    static all: FakeMap[] = [];
    static throwNext = false;
    handlers = new Map<string, Handler[]>();
    sources = new Map<string, { setData: ReturnType<typeof vi.fn> }>();
    layers: string[] = [];
    controls: unknown[] = [];
    layout = new Map<string, string>();
    fitBounds = vi.fn();
    zoomIn = vi.fn();
    zoomOut = vi.fn();
    removed = false;
    els: HTMLElement[] = [];
    resize = vi.fn();
    options: Record<string, unknown>;
    constructor(options: Record<string, unknown>) {
      if (FakeMap.throwNext) {
        FakeMap.throwNext = false;
        throw new Error("no context");
      }
      this.options = options;
      FakeMap.all.push(this);
    }
    on(event: string, h: Handler) {
      this.handlers.set(event, [...(this.handlers.get(event) ?? []), h]);
    }
    fire(event: string, e?: unknown) {
      for (const h of this.handlers.get(event) ?? []) h(e);
    }
    addControl(c: { onAdd?: () => HTMLElement }) {
      this.controls.push(c);
      const el = c.onAdd?.();
      if (el) this.els.push(document.body.appendChild(el));
    }
    addSource(id: string) {
      this.sources.set(id, { setData: vi.fn() });
    }
    getSource(id: string) {
      return this.sources.get(id);
    }
    addLayer(l: { id: string }) {
      this.layers.push(l.id);
    }
    setLayoutProperty(id: string, _p: string, v: string) {
      this.layout.set(id, v);
    }
    /** 1° = 1000 px, enough to test the hover distance. */
    project([lng, lat]: [number, number]) {
      return { x: lng * 1000, y: -lat * 1000 };
    }
    remove() {
      this.removed = true;
      for (const el of this.els) el.remove();
    }
  }
  class NavigationControl {}
  return { FakeMap, NavigationControl, webgl: true };
});

vi.mock("maplibre-gl", () => ({
  Map: fake.FakeMap,
  NavigationControl: fake.NavigationControl,
  setWorkerUrl: vi.fn(),
}));
vi.mock("maplibre-gl/dist/maplibre-gl.css", () => ({}));
vi.mock("maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url", () => ({ default: "/worker.js" }));
vi.mock("./map-types", async (orig) => ({
  ...(await orig<typeof import("./map-types")>()),
  hasWebGL2: () => fake.webgl,
}));

const { default: RouteMap } = await import("./RouteMap");

class FakeResizeObserver {
  observe() {}
  disconnect() {}
  unobserve() {}
}

const labels: RouteMapProps["labels"] = {
  fitTracks: "Fit",
  startFinish: "Markers",
  fullScreen: "Full screen",
  zoomIn: "In",
  zoomOut: "Out",
  noWebgl: "No WebGL",
  noBasemap: "Offline",
};

let tracks: MapTrack[];
beforeEach(async () => {
  fake.FakeMap.all = [];
  fake.webgl = true;
  vi.stubGlobal("ResizeObserver", FakeResizeObserver);
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => ({ ok: true, json: async () => ({ version: 8, sources: {}, layers: [] }) })),
  );
  useCursor.setState({ x: undefined, source: undefined });
  const r = await decodeFit(loadFixture("ride.fit"));
  if (!r.ok) throw new Error();
  tracks = [
    {
      id: "a",
      slot: 0,
      track: buildTrack(r.file.activities[0]!, "distance", distanceUnit("metric"))!,
    },
  ];
});

const renderMap = (over: Partial<RouteMapProps> = {}) =>
  render(
    <RouteMap
      tracks={tracks}
      single
      interactive
      cooperative
      themeKey="light"
      labels={labels}
      {...over}
    />,
  );
// waitFor retries only on a throw, so throw until the map exists.
const map = () =>
  waitFor(() => {
    const m = fake.FakeMap.all.at(-1);
    if (!m) throw new Error("map not created yet");
    return m;
  });

describe("RouteMap", () => {
  it("loads the basemap, draws cased tracks with markers and follows the shared cursor", async () => {
    renderMap();
    const m = await map();
    expect(m.options).toMatchObject({
      cooperativeGestures: true,
      interactive: true,
      style: { version: 8 },
    });
    act(() => m.fire("load"));
    expect(m.layers).toEqual(["casing-0", "line-0", "se-0", "cursor"]);
    expect(screen.getByTestId("maplibre").dataset.ready).toBe("true");
    act(() => useCursor.getState().set(4, "chart"));
    const setData = m.sources.get("cursor")!.setData;
    expect(setData.mock.lastCall![0].features).toHaveLength(1);
    act(() => useCursor.getState().set(undefined, "chart"));
    expect(setData.mock.lastCall![0].features).toHaveLength(0);
  });

  it("has fit, start/finish and full-screen controls", async () => {
    const onExpand = vi.fn();
    renderMap({ onExpand });
    const m = await map();
    act(() => m.fire("load"));
    fireEvent.click(screen.getByRole("button", { name: "Fit" }));
    expect(m.fitBounds).toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "In" }));
    fireEvent.click(screen.getByRole("button", { name: "Out" }));
    expect(m.zoomIn).toHaveBeenCalled();
    expect(m.zoomOut).toHaveBeenCalled();
    const markers = screen.getByRole("button", { name: "Markers" });
    expect(markers.getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(markers);
    expect(markers.getAttribute("aria-pressed")).toBe("false");
    expect(m.layout.get("se-0")).toBe("none");
    fireEvent.click(screen.getByRole("button", { name: "Full screen" }));
    expect(onExpand).toHaveBeenCalled();
  });

  it("moves the shared cursor when the pointer is near a track, and clears it when it leaves", async () => {
    vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => (cb(0), 1));
    renderMap();
    const m = await map();
    const t = tracks[0]!.track;
    const at = (i: number, dx = 0) => ({
      lngLat: { lng: t.lon[i]!, lat: t.lat[i]! },
      point: { x: t.lon[i]! * 1000 + dx, y: -t.lat[i]! * 1000 },
    });
    act(() => m.fire("mousemove", at(300)));
    expect(useCursor.getState()).toMatchObject({ x: t.x[300], source: "map" });
    act(() => m.fire("click", at(300, 100))); // 100 px away from the track
    expect(useCursor.getState().x).toBeUndefined();
    act(() => m.fire("mousemove", at(10)));
    act(() => m.fire("mouseout"));
    expect(useCursor.getState().x).toBeUndefined();
  });

  it("is a static preview without controls when not interactive", async () => {
    renderMap({ interactive: false });
    const m = await map();
    expect(m.controls).toHaveLength(0);
    expect(screen.queryByRole("button", { name: "In" })).toBeNull();
    expect(m.handlers.has("mousemove")).toBe(false);
  });

  it("draws tracks on a blank background offline, and cleans up", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Promise.reject(new Error("offline"))),
    );
    const { unmount } = renderMap({ themeKey: "dark" });
    const m = await map();
    expect((m.options.style as { layers: { id: string }[] }).layers[0]!.id).toBe("background");
    expect(await screen.findByText("Offline")).toBeTruthy();
    unmount();
    expect(m.removed).toBe(true);
  });

  it("falls back to SVG tracks without WebGL2, following the cursor", async () => {
    fake.webgl = false;
    renderMap();
    expect(screen.getByRole("img", { name: "No WebGL" })).toBeTruthy();
    act(() => useCursor.getState().set(4, "chart"));
    expect(screen.getAllByTestId("svg-cursor")).toHaveLength(1);
  });

  it("falls back to SVG when the map can't start", async () => {
    fake.FakeMap.throwNext = true;
    renderMap();
    expect(await screen.findByRole("img", { name: "No WebGL" })).toBeTruthy();
  });
});
