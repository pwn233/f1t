import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type uPlot from "uplot";
import UplotChart from "./UplotChart";
import type { UplotChartProps } from "./chart-types";

/** Stands in for uPlot (no canvas in happy-dom) and records how the chart drives it. */
const { FakePlot } = vi.hoisted(() => {
  class FakePlot {
    static all: FakePlot[] = [];
    cursor: { left?: number } = { left: -1 };
    over = document.createElement("div");
    bbox = { left: 0, top: 0, width: 200, height: 80 };
    ctx = {
      save: vi.fn(),
      restore: vi.fn(),
      beginPath: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      stroke: vi.fn(),
      fillText: vi.fn(),
      setLineDash: vi.fn(),
    };
    destroyed = false;
    data: uPlot.AlignedData;
    opts: uPlot.Options;
    constructor(opts: uPlot.Options, data: uPlot.AlignedData, el: HTMLElement) {
      this.opts = opts;
      this.data = data;
      Object.defineProperty(this.over, "clientWidth", { value: 200 });
      Object.defineProperty(this.over, "clientHeight", { value: 80 });
      this.over.getBoundingClientRect = () =>
        ({ left: 10, top: 0, width: 200, height: 80 }) as DOMRect;
      el.appendChild(this.over);
      FakePlot.all.push(this);
    }
    setCursor(o: { left: number }) {
      this.cursor.left = o.left;
      this.opts.hooks!.setCursor!.forEach((h) => h!(this as never));
    }
    posToVal(left: number) {
      return left / 10;
    }
    valToPos(x: number) {
      return x * 10;
    }
    setData(d: uPlot.AlignedData) {
      this.data = d;
    }
    setSize() {}
    redraw() {
      this.opts.hooks!.draw!.forEach((h) => h!(this as never));
    }
    destroy() {
      this.destroyed = true;
    }
  }
  return { FakePlot };
});
vi.mock("uplot", () => ({ default: FakePlot }));
vi.mock("uplot/dist/uPlot.min.css", () => ({}));

class FakeResizeObserver {
  private readonly cb: ResizeObserverCallback;
  constructor(cb: ResizeObserverCallback) {
    this.cb = cb;
  }
  observe() {
    this.cb([{ contentRect: { width: 200, height: 80 } } as ResizeObserverEntry], this as never);
  }
  disconnect() {}
  unobserve() {}
}

// Stable like ChartPanel's memoised formatters: a new formatter rebuilds the chart.
const formatX = (v: number) => `x${v}`;
const formatY = (v: number) => `y${v}`;
const line = { x: Float64Array.from([0, 10, 20]), y: Float64Array.from([1, 2, 3]) };
const props = (over: Partial<UplotChartProps> = {}): UplotChartProps => ({
  series: [
    { line, colorVar: "--foreground" },
    { line: undefined, colorVar: "--file-b", dash: [6, 4] },
  ],
  formatX,
  formatY,
  laps: [10],
  onCursor: vi.fn(),
  label: "Speed",
  valueText: "1 km",
  themeKey: "light",
  ...over,
});

beforeEach(() => {
  FakePlot.all = [];
  vi.stubGlobal("ResizeObserver", FakeResizeObserver);
});

describe("UplotChart", () => {
  it("builds a synced chart with one series per file and formatted axes", () => {
    render(<UplotChart {...props()} />);
    const u = FakePlot.all[0]!;
    expect(u.opts.series).toHaveLength(3);
    expect(u.opts.cursor?.sync?.key).toBe("f1t");
    expect(u.opts.series[2]!.dash).toEqual([6, 4]);
    const [xAxis, yAxis] = u.opts.axes!;
    expect((xAxis!.values as (u: unknown, v: number[]) => string[])(null, [1])).toEqual(["x1"]);
    expect((yAxis!.values as (u: unknown, v: number[]) => string[])(null, [2])).toEqual(["y2"]);
    expect(u.data[0]).toEqual([0, 10, 20]);
    expect(screen.getByRole("slider", { name: "Speed" }).getAttribute("aria-valuetext")).toBe(
      "1 km",
    );
  });

  it("colours a single series by zone, but not compared series", () => {
    const one = { series: [{ line, colorVar: "--chart-accent" }], zones: [1.5, 2.5] };
    render(<UplotChart {...props(one)} />);
    expect(typeof FakePlot.all[0]!.opts.series[1]!.stroke).toBe("function");
    render(<UplotChart {...props({ zones: [1.5, 2.5] })} />);
    expect(typeof FakePlot.all[1]!.opts.series[1]!.stroke).toBe("string");
  });

  it("scrubs with ←/→, Home and End, reporting the cursor's x value", () => {
    const onCursor = vi.fn();
    render(<UplotChart {...props({ onCursor })} />);
    const slider = screen.getByRole("slider");
    act(() => void fireEvent.keyDown(slider, { key: "ArrowRight" }));
    expect(onCursor).toHaveBeenLastCalledWith(0.2);
    expect(slider.getAttribute("aria-valuenow")).toBe("1");
    act(() => void fireEvent.keyDown(slider, { key: "ArrowRight", shiftKey: true }));
    expect(onCursor).toHaveBeenLastCalledWith(2.2);
    act(() => void fireEvent.keyDown(slider, { key: "End" }));
    expect(onCursor).toHaveBeenLastCalledWith(19.9);
    act(() => void fireEvent.keyDown(slider, { key: "ArrowLeft" }));
    expect(onCursor).toHaveBeenLastCalledWith(19.7);
    act(() => void fireEvent.keyDown(slider, { key: "Home" }));
    expect(onCursor).toHaveBeenLastCalledWith(0);
    onCursor.mockClear();
    act(() => void fireEvent.keyDown(slider, { key: "a" }));
    expect(onCursor).not.toHaveBeenCalled();
  });

  it("starts from the right edge on ← and reports leaving the chart", () => {
    const onCursor = vi.fn();
    render(<UplotChart {...props({ onCursor })} />);
    act(() => void fireEvent.keyDown(screen.getByRole("slider"), { key: "ArrowLeft" }));
    expect(onCursor).toHaveBeenLastCalledWith(19.8);
    act(() => FakePlot.all[0]!.setCursor({ left: -10 }));
    expect(onCursor).toHaveBeenLastCalledWith(undefined);
  });

  it("scrubs on touch drags but leaves mouse moves to uPlot", () => {
    const onCursor = vi.fn();
    render(<UplotChart {...props({ onCursor })} />);
    const over = FakePlot.all[0]!.over;
    expect(over.style.touchAction).toBe("pan-y");
    act(
      () =>
        void over.dispatchEvent(
          Object.assign(new Event("pointermove"), { pointerType: "mouse", clientX: 60 }),
        ),
    );
    expect(onCursor).not.toHaveBeenCalled();
    act(
      () =>
        void over.dispatchEvent(
          Object.assign(new Event("pointerdown"), { pointerType: "touch", clientX: 60 }),
        ),
    );
    expect(onCursor).toHaveBeenLastCalledWith(5);
  });

  it("draws lap lines, rebuilds on theme change and cleans up", () => {
    const { rerender, unmount } = render(<UplotChart {...props()} />);
    const first = FakePlot.all[0]!;
    first.redraw();
    expect(first.ctx.fillText).toHaveBeenCalledWith("L2", expect.any(Number), expect.any(Number));
    rerender(<UplotChart {...props({ laps: [] })} />);
    first.ctx.fillText.mockClear();
    first.redraw();
    expect(first.ctx.fillText).not.toHaveBeenCalled();
    rerender(<UplotChart {...props({ laps: [], themeKey: "dark" })} />);
    expect(first.destroyed).toBe(true);
    expect(FakePlot.all).toHaveLength(2);
    unmount();
    expect(FakePlot.all[1]!.destroyed).toBe(true);
  });
});
