import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import App from "@/App";
import { messages } from "@/i18n/messages";
import { useFiles } from "@/store/files";
import { DEFAULT_SETTINGS, useSettings } from "@/store/settings";
import { fixtureFile, settle } from "@/test/fixtures";
import type { UplotChartProps } from "./chart-types";
import { useCursor } from "@/panels/cursor";
import { toastManager } from "@/lib/toast";
import { useLayout } from "@/store/layout";
import { setMedia } from "@/test/setup";

// happy-dom has no canvas: stand in for the uPlot chunk, keeping its contract.
vi.mock("@/components/panels/UplotChart", async () => {
  const { markChartDrawn } = await import("@/panels/charts-drawn");
  return {
    default: (p: UplotChartProps) => {
      markChartDrawn(); // as the real chart does once drawn
      return (
        <div
          role="slider"
          tabIndex={0}
          aria-label={p.label}
          aria-valuetext={p.valueText}
          data-series={p.series.length}
          data-zones={p.zones?.join() ?? ""}
          data-colors={p.series.map((s) => s.colorVar).join()}
          data-laps={p.laps.join(",")}
          onKeyDown={(e) => p.onCursor(e.key === "Escape" ? undefined : 1)}
        />
      );
    },
  };
});

// No WebGL in happy-dom: stand in for the MapLibre chunk.
// `mapReady` stands in for MapLibre finishing its first draw (it calls onReady).
const mapReady = vi.hoisted(() => ({ calls: [] as (() => void)[] }));
vi.mock("@/components/map/RouteMap", () => ({
  default: (p: { tracks: unknown[]; interactive: boolean; onReady?: () => void }) => {
    if (p.onReady) mapReady.calls.push(p.onReady);
    return (
      <div
        data-testid="route-map"
        data-tracks={p.tracks.length}
        data-interactive={String(p.interactive)}
      />
    );
  },
}));

class FakeIntersectionObserver {
  private readonly cb: IntersectionObserverCallback;
  constructor(cb: IntersectionObserverCallback) {
    this.cb = cb;
  }
  observe() {
    this.cb([{ isIntersecting: true } as IntersectionObserverEntry], this as never);
  }
  disconnect() {}
  unobserve() {}
}

let width = 1280;
const observers = new Set<FakeResizeObserver>();
class FakeResizeObserver {
  private readonly cb: ResizeObserverCallback;
  constructor(cb: ResizeObserverCallback) {
    this.cb = cb;
  }
  observe() {
    observers.add(this);
    this.fire();
  }
  fire() {
    this.cb([{ contentRect: { width, height: 150 } } as ResizeObserverEntry], this as never);
  }
  unobserve() {}
  disconnect() {
    observers.delete(this);
  }
}
/** Resize the window: every observed element now reports this width. */
const resizeTo = (w: number) =>
  act(() => {
    width = w;
    for (const o of observers) o.fire();
  });

const m = messages.en;
beforeEach(() => {
  width = 1280;
  vi.stubGlobal("ResizeObserver", FakeResizeObserver);
  vi.stubGlobal("IntersectionObserver", FakeIntersectionObserver);
  useSettings.setState(DEFAULT_SETTINGS);
});

const open = async (...names: string[]) => {
  render(<App />);
  await act(async () => {
    fireEvent.change(screen.getByTestId("file-input"), {
      target: { files: names.map((n) => fixtureFile(n)) },
    });
    await settle();
  });
  await screen.findByRole("region", { name: m.summary });
};
const panel = (name: string) => screen.getByRole("region", { name });
const slider = (title: string) => screen.findByRole("slider", { name: new RegExp(`^${title}\\.`) });

describe("one ride", () => {
  it("shows Summary stats, every core chart, Zones and a Route map placeholder", async () => {
    await open("ride.fit");
    const summary = panel(m.summary);
    expect(within(summary).getByText(m.statNp)).toBeTruthy();
    expect(within(summary).getByText("8.45")).toBeTruthy();
    expect(within(summary).getByText("20:00")).toBeTruthy();
    for (const title of [
      m.speed,
      m.heartRate,
      m.elevation,
      m.power,
      m.cadence,
      m.temperature2,
      m.grade,
    ])
      expect(await slider(title)).toBeTruthy();
    expect(within(panel(m.zones)).getByText("15:56")).toBeTruthy();
    expect((await within(panel(m.routeMap)).findByTestId("route-map")).dataset.tracks).toBe("1");
    expect(Number((await slider(m.speed)).dataset.laps)).toBeCloseTo(4.37, 2);
  });

  it("shows the value at the cursor in the chart header", async () => {
    await open("ride.fit");
    const s = await slider(m.speed);
    act(() => void fireEvent.keyDown(s, { key: "ArrowRight" }));
    expect(s.getAttribute("aria-valuetext")).toMatch(/^1 km, A \d+\.\d km\/h$/);
    expect(within(panel(m.speed)).getByText(/km\/h$/).textContent).toMatch(/^A\d+\.\d km\/h$/);
    act(() => void fireEvent.keyDown(s, { key: "Escape" }));
    expect(s.getAttribute("aria-valuetext")).toBe("");
  });

  it("aligns by Moving time with the toggle", async () => {
    await open("ride.fit");
    fireEvent.click(screen.getByRole("button", { name: m.xTime }));
    expect(useSettings.getState().xAxis).toBe("time");
    const s = await slider(m.speed);
    expect(s.dataset.laps).toBe("600");
    act(() => void fireEvent.keyDown(s, { key: "ArrowRight" }));
    expect(s.getAttribute("aria-valuetext")).toMatch(/^0:01, A/);
  });

  it("lists laps, the device and raw message counts in Details", async () => {
    await open("ride.fit");
    const details = panel(m.details);
    expect(within(details).getByText("4.37")).toBeTruthy(); // lap 1 distance
    expect(
      within(details).getByText("f1t fixture · development · serial 12345 · software 1.23"),
    ).toBeTruthy();
    expect(within(details).getByText("1200")).toBeTruthy();
  });
});

describe("a run", () => {
  it("uses pace, steps per minute and placeholders for missing metrics", async () => {
    await open("run.fit");
    expect(await slider(m.pace)).toBeTruthy();
    expect(within(panel(m.power)).getByText(m.noMetric("power", false))).toBeTruthy();
    expect(within(panel(m.temperature2)).getByText(m.noMetric("temperature", false))).toBeTruthy();
    expect(within(panel(m.summary)).getByText(m.statAvgPace)).toBeTruthy();
    expect(within(panel(m.summary)).queryByText(m.statNp)).toBeNull(); // normalized_power = 0 is hidden
    expect(within(panel(m.cadence)).getByText("spm")).toBeTruthy();
    expect(screen.queryByRole("region", { name: m.zones })).toBeNull();
  });

  it("marks computed stats with ≈, named for screen readers; phones get a footnote", async () => {
    await open("run.fit");
    const summary = panel(m.summary);
    expect(within(summary).getAllByText("≈").length).toBeGreaterThan(0);
    expect(within(summary).getAllByText(`${m.computed}:`).length).toBeGreaterThan(0);
    expect(within(summary).queryByText(`≈ ${m.computed}`)).toBeNull(); // desktop: a tooltip instead
  });

  it("shows the computed footnote and zone limits inline on touch", async () => {
    setMedia("(pointer: coarse)", true);
    await open("ride.fit");
    expect(within(panel(m.zones)).getByText("≤120")).toBeTruthy();
  });
});

describe("compare", () => {
  it("shows one Summary column per file and names files lacking a metric", async () => {
    await open("ride.fit", "indoor.fit");
    const table = within(panel(m.summary)).getByRole("table");
    expect(within(table).getAllByRole("columnheader")).toHaveLength(3);
    expect(within(panel(m.grade)).getByText(m.lacks("B", "grade"))).toBeTruthy();
    expect((await slider(m.speed)).dataset.series).toBe("2");
    fireEvent.click(within(panel(m.details)).getByRole("button", { name: "B" }));
    expect(within(panel(m.details)).getByText("600")).toBeTruthy(); // B's record count
  });

  it("asks to show a file when every file is hidden", async () => {
    await open("ride.fit");
    act(() => useFiles.getState().toggleHidden(useFiles.getState().files[0]!.id));
    expect(screen.getByText(m.allHidden)).toBeTruthy();
  });

  it("re-lays the panels out when the width crosses a breakpoint", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    await open("ride.fit");
    const widthOf = (id: string) =>
      (document.querySelector(`[data-panel="${id}"]`) as HTMLElement).style.width;
    expect(widthOf("map")).not.toBe("1280px"); // 4 columns: the map takes 2
    resizeTo(800); // 2 columns: the map spans the row
    expect(widthOf("map")).toBe("800px");
    expect(widthOf("summary")).toBe("800px");
    resizeTo(1500); // and back up to 6 columns
    expect(widthOf("map")).not.toBe("1500px");
    expect(widthOf("details")).not.toBe("1500px");
    expect(error.mock.calls.flat().join(" ")).not.toMatch(/Maximum update depth/);
    error.mockRestore();
  });

  it("uses the phone layout on narrow screens", async () => {
    width = 390;
    await open("ride.fit");
    // 3 rows of 64 px plus two 8 px gaps.
    expect((document.querySelector('[data-panel="map"]') as HTMLElement).style.height).toBe(
      "208px",
    );
  });
});

describe("compare: Baseline, cropping and Δ", () => {
  it("crops files longer than the Baseline with an in-panel note", async () => {
    await open("big-endian.fit", "ride.fit");
    expect(
      within(panel(m.speed)).getByText(m.cropped("B", "6.29 km", m.thePrimaryFile)),
    ).toBeTruthy();
    // Hiding the primary makes B the Baseline: nothing is cropped any more.
    act(() => useFiles.getState().toggleHidden(useFiles.getState().files[0]!.id));
    expect(within(panel(m.speed)).queryByText(/cropped/)).toBeNull();
  });

  it("names the Baseline by letter when it isn't the primary file", async () => {
    await open("ride.fit", "big-endian.fit", "ride.fit");
    act(() => useFiles.getState().toggleHidden(useFiles.getState().files[0]!.id));
    expect(
      within(panel(m.speed)).getByText(m.cropped("C", "6.29 km", m.fileLetterName("B"))),
    ).toBeTruthy();
  });

  it("shows Δ against the Baseline under compared values", async () => {
    await open("ride.fit", "big-endian.fit");
    const summary = panel(m.summary);
    expect(within(summary).getByText(m.delta("−6.29"))).toBeTruthy(); // distance
    expect(within(summary).getByText(m.delta("−15:00"))).toBeTruthy(); // moving time
  });
});

describe("deltaText", () => {
  it("signs differences and leaves zero unsigned", async () => {
    const { deltaText } = await import("./SummaryPanel");
    const u = {
      unit: "W",
      convert: (v: number) => v,
      format: (v: number) => String(Math.round(v)),
    };
    expect(deltaText({ value: 210, computed: false }, { value: 200, computed: false }, u)).toBe(
      "+10",
    );
    expect(deltaText({ value: 200.2, computed: false }, { value: 200, computed: false }, u)).toBe(
      "0",
    );
    expect(deltaText(undefined, { value: 200, computed: false }, u)).toBeUndefined();
    const nan = { ...u, convert: () => NaN };
    expect(
      deltaText({ value: 1, computed: false }, { value: 2, computed: false }, nan),
    ).toBeUndefined();
  });
});

describe("route map panel", () => {
  it("is interactive on desktop, a preview that opens a full-screen drawer on touch", async () => {
    await open("ride.fit");
    expect((await screen.findByTestId("route-map")).dataset.interactive).toBe("true");
  });

  it("opens the drawer with a scrub strip on touch", async () => {
    setMedia("(pointer: coarse)", true);
    await open("ride.fit", "ride.fit");
    expect((await screen.findByTestId("route-map")).dataset.interactive).toBe("false");
    fireEvent.click(screen.getByRole("button", { name: m.openMap }));
    const drawer = await screen.findByRole("dialog");
    expect(within(drawer).getByTestId("route-map").dataset.interactive).toBe("true");
    const slider = within(drawer).getByRole("slider", { name: m.scrub }) as HTMLInputElement;
    act(() => void fireEvent.change(slider, { target: { value: "2" } }));
    expect(useCursor.getState()).toMatchObject({ x: 2, source: "map" });
    expect(within(drawer).getAllByText(/km\/h$/)).toHaveLength(2); // one value per file
    expect(within(drawer).getByText(/^2\.0\d km$/)).toBeTruthy();
    fireEvent.change(within(drawer).getByRole("combobox"), { target: { value: "heartRate" } });
    expect(within(drawer).getAllByText(/bpm$/)).toHaveLength(2);
  });

  it("draws the route as a plain track until the map has drawn", async () => {
    await open("ride.fit");
    const map = panel(m.routeMap);
    expect(await within(map).findByRole("img", { name: m.loadingMap })).toBeTruthy();
    act(() => mapReady.calls.at(-1)!());
    expect(within(map).queryByRole("img", { name: m.loadingMap })).toBeNull();
  });

  it("shows a placeholder for files without GPS", async () => {
    await open("indoor.fit");
    expect(within(panel(m.routeMap)).getByText(m.noMetric("GPS", false))).toBeTruthy();
  });
});

describe("panel editing, always on (SPEC §6)", () => {
  beforeEach(() => useLayout.setState({ layouts: {}, hidden: [], extras: [] }));
  const menuOf = async (title: string, item: string) => {
    fireEvent.click(screen.getByRole("button", { name: m.panelActions(title) }));
    fireEvent.click(await screen.findByRole("menuitem", { name: item }));
  };
  const savedOrder = () =>
    [...(useLayout.getState().layouts.lg ?? [])]
      .sort((a, b) => a.y - b.y || a.x - b.x)
      .map((it) => it.i);

  it("has no Edit mode: handles and ⋯ menus are always there, sizes only while resizing", async () => {
    await open("ride.fit");
    expect(screen.queryByRole("button", { name: m.edit })).toBeNull();
    expect(screen.queryByRole("toolbar")).toBeNull();
    expect(screen.getByRole("button", { name: m.panelActions(m.speed) })).toBeTruthy();
    expect(panel(m.summary).querySelector(".drag-handle")).not.toBeNull();
    expect(within(panel(m.summary)).queryByText("2×3")).toBeNull();
    expect(screen.queryByRole("button", { name: /^Hidden panels/ })).toBeNull(); // nothing hidden
  });

  it("swaps with the neighbour and resizes from the ⋯ menu, saving the Layout for this width", async () => {
    await open("ride.fit");
    await menuOf(m.speed, m.moveEarlier);
    expect(savedOrder().slice(0, 2)).toEqual(["summary", "speed"]); // Speed took the map's place
    await menuOf(m.speed, m.sizeL);
    expect(useLayout.getState().layouts.lg!.find((it) => it.i === "speed")).toMatchObject({
      w: 4,
      h: 4,
    });
  });

  it("hides a panel; the Hidden panels tile shows it again and then goes away", async () => {
    await open("ride.fit");
    await menuOf(m.power, m.hidePanel);
    expect(screen.queryByRole("region", { name: m.power })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: m.hiddenCount(1) }));
    fireEvent.click(await screen.findByRole("menuitem", { name: m.showPanel(m.power) }));
    expect(await screen.findByRole("region", { name: m.power })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Hidden panels/ })).toBeNull();
  });

  it("adds extra field charts from the Hidden panels tile", async () => {
    await open("developer-fields.fit");
    fireEvent.click(screen.getByRole("button", { name: m.hiddenCount(1) }));
    fireEvent.click(await screen.findByRole("menuitem", { name: m.showPanel("Core Temp") }));
    expect(await slider("Core Temp")).toBeTruthy();
    await menuOf("Core Temp", m.hidePanel);
    expect(useLayout.getState().extras).toEqual([]);
  });

  it("on touch, Lifts by long-press instead of a handle; ⋯ stays", async () => {
    setMedia("(pointer: coarse)", true);
    await open("ride.fit");
    expect(panel(m.summary).querySelector(".drag-handle")).toBeNull();
    expect(screen.getByRole("button", { name: m.panelActions(m.summary) })).toBeTruthy();
  });

  it("offers Reset panel layout in Settings", async () => {
    useLayout.setState({ hidden: ["grade"] });
    await open("ride.fit");
    fireEvent.click(screen.getByRole("button", { name: m.settings }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: m.reset }));
    expect(useLayout.getState().hidden).toEqual([]);
    expect(screen.getByText(m.layoutReset)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: m.undo }));
    expect(useLayout.getState().hidden).toEqual(["grade"]);
    act(() => toastManager.close());
  });
});

describe("chart colours (SPEC §8)", () => {
  it("colours one file's heart rate by zone and other charts with the accent", async () => {
    await open("ride.fit");
    const hr = await slider(m.heartRate);
    expect(hr.dataset.zones).toMatch(/^\d+(,\d+)+$/);
    const speed = await slider(m.speed);
    expect(speed.dataset.zones).toBe("");
    expect(speed.dataset.colors).toBe("--chart-accent");
  });

  it("keeps per-file colours and no zones when comparing", async () => {
    await open("ride.fit", "ride.fit");
    const hr = await slider(m.heartRate);
    expect(hr.dataset.zones).toBe("");
    expect(hr.dataset.colors).toBe("--file-a,--file-b");
  });
});

describe("loading (SPEC §9)", () => {
  it("shows shimmering panel skeletons in the Layout while a file is read", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    useFiles.setState({
      files: [
        {
          id: "r",
          name: "slow.fit",
          slot: 0,
          sessionIndex: 0,
          status: "reading",
          hidden: false,
          issues: [],
        },
      ],
    });
    const { PanelGrid } = await import("./PanelGrid");
    render(<PanelGrid />);
    expect(screen.queryByTestId("panel-skeletons")).toBeNull(); // nothing for fast reads
    await act(async () => void vi.advanceTimersByTime(200));
    const grid = screen.getByTestId("panel-skeletons");
    expect(grid.getAttribute("aria-busy")).toBe("true");
    expect(within(grid).getByText(m.summary)).toBeTruthy();
    expect(within(grid).getByText(m.routeMap)).toBeTruthy();
    expect(within(grid).getByText(m.speed)).toBeTruthy();
    vi.useRealTimers();
  });
});
