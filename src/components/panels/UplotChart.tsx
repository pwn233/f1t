// The uPlot chart (lazy chunk, SPEC §9). Shared cursor, keyboard and touch scrubbing, lap lines.
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import uPlot from "uplot";
import "uplot/dist/uPlot.min.css";
import { useCursor } from "@/panels/cursor";
import { markChartDrawn } from "@/panels/charts-drawn";
import { downsample, joinLines } from "@/panels/prepare";
import { zoneStops, ZONE_VARS } from "@/panels/zones";
import { SYNC_KEY, type UplotChartProps } from "./chart-types";

type SetCursor = (opts: { left: number; top: number }, fire?: boolean, pub?: boolean) => void;

const css = (name: string) =>
  getComputedStyle(document.documentElement).getPropertyValue(name).trim();
const FONT = '11px "IBM Plex Mono", "IBM Plex Sans Thai", monospace';

export default function UplotChart(props: UplotChartProps) {
  const { series, formatX, formatY, invertY, laps, label, valueText, themeKey, zones } = props;
  const zoneKey = zones?.join() ?? "";
  const host = useRef<HTMLDivElement>(null);
  const plot = useRef<uPlot | null>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });

  useEffect(() => {
    const el = host.current!;
    el.setAttribute("aria-valuenow", "0");
    const ro = new ResizeObserver(([entry]) => {
      const { width, height } = entry!.contentRect;
      setSize({ width: Math.floor(width), height: Math.floor(height) });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // About 2 points per pixel per file; recomputed per 100 px of width.
  const bucketWidth = Math.max(100, Math.ceil(size.width / 100) * 100);
  const data = useMemo(
    () =>
      joinLines(series.map((s) => s.line && downsample(s.line, bucketWidth))) as uPlot.AlignedData,
    [series, bucketWidth],
  );

  // Latest props for uPlot's callbacks and for (re)building, without rebuilding on every change.
  const latest = useRef({ onCursor: props.onCursor, laps, data, size, series, xMax: props.xMax });
  useLayoutEffect(() => {
    latest.current = { onCursor: props.onCursor, laps, data, size, series, xMax: props.xMax };
  });

  const ready = size.width > 0 && size.height > 0;
  const colorKey = series.map((s) => s.colorVar).join();
  const seriesCount = series.length;
  useEffect(() => {
    if (!ready) return;
    const { size, data, series } = latest.current;
    const muted = css("--muted-foreground");
    const border = css("--border");
    const ink = css("--foreground");
    // One series with zones: its line takes the colour of the zone its value is in (SPEC §8).
    const bounds = series.length === 1 && zoneKey ? zoneKey.split(",").map(Number) : [];
    const zoneColors = ZONE_VARS.map(css);
    const zoneStroke = (u: uPlot) => {
      const { min, max } = u.scales.y;
      if (min === undefined || max === undefined || max <= min) return zoneColors[0]!;
      const y0 = u.valToPos(min, "y", true);
      const g = u.ctx.createLinearGradient(0, y0, 0, u.valToPos(max, "y", true));
      for (const s of zoneStops(bounds, min, max)) g.addColorStop(s.offset, zoneColors[s.zone]!);
      return g;
    };
    const axis: uPlot.Axis = {
      stroke: muted,
      font: FONT,
      grid: { stroke: border, width: 1 },
      ticks: { stroke: border, width: 1, size: 4 },
    };
    let applyingMapCursor = false;
    const opts: uPlot.Options = {
      width: size.width,
      height: size.height,
      padding: [16, 6, 0, 0], // a strip above the plot for lap labels
      legend: { show: false },
      cursor: {
        sync: { key: SYNC_KEY },
        drag: { x: false, y: false },
        y: false,
        points: { size: 7, fill: ink },
      },
      scales: {
        x: {
          time: false,
          // From 0 to the Baseline's length when known (SPEC §3), else the data's extent.
          range: (_u, min, max) => [Math.min(0, min), latest.current.xMax || max],
        },
        y: { dir: invertY ? -1 : 1 },
      },
      axes: [
        { ...axis, size: 26, values: (_, vals) => vals.map(formatX) },
        { ...axis, size: 42, values: (_, vals) => vals.map(formatY) },
      ],
      series: [
        {},
        ...series.map((s) => ({
          stroke: bounds.length ? zoneStroke : css(s.colorVar),
          width: series.length === 1 ? 2 : 1.5,
          dash: s.dash,
          points: { show: false },
          spanGaps: false,
        })),
      ],
      hooks: {
        setCursor: [
          (u) => {
            const left = u.cursor.left ?? -1;
            const x = left >= 0 ? u.posToVal(left, "x") : undefined;
            latest.current.onCursor(x);
            // Tell the Route map, unless this move came from the map.
            if (!applyingMapCursor) useCursor.getState().set(x, "chart");
            const w = u.over.clientWidth || 1;
            host.current?.setAttribute(
              "aria-valuenow",
              String(left >= 0 ? Math.round((left / w) * 100) : 0),
            );
          },
        ],
        draw: [
          (u) => {
            const xs = latest.current.laps;
            if (!xs.length) return;
            // Lap lines: thin, dotted and faded so they never compete with the data; labels sit in
            // the strip above the plot, not on the line.
            const ctx = u.ctx;
            const dpr = devicePixelRatio;
            ctx.save();
            ctx.strokeStyle = muted;
            ctx.fillStyle = muted;
            ctx.lineWidth = dpr;
            ctx.setLineDash([2 * dpr, 3 * dpr]);
            ctx.font = FONT.replace("11px", `${Math.round(10 * dpr)}px`);
            xs.forEach((x, i) => {
              const px = Math.round(u.valToPos(x, "x", true)) + 0.5;
              ctx.globalAlpha = 0.55;
              ctx.beginPath();
              ctx.moveTo(px, u.bbox.top);
              ctx.lineTo(px, u.bbox.top + u.bbox.height);
              ctx.stroke();
              ctx.globalAlpha = 1;
              ctx.fillText(`L${i + 2}`, px - 6 * dpr, u.bbox.top - 4 * dpr);
            });
            ctx.restore();
          },
        ],
      },
    };
    const u = new uPlot(opts, data, host.current!);
    markChartDrawn();
    plot.current = u;

    // Touch scrub: a horizontal drag moves the cursor; vertical panning still scrolls the page.
    const over = u.over;
    over.style.touchAction = "pan-y";
    const touch = (e: PointerEvent) => {
      if (e.pointerType !== "touch") return;
      const rect = over.getBoundingClientRect();
      (u.setCursor as SetCursor)({ left: e.clientX - rect.left, top: rect.height / 2 }, true, true);
    };
    over.addEventListener("pointerdown", touch);
    over.addEventListener("pointermove", touch);
    // The map moved the cursor: follow it without echoing it back.
    const unsubscribe = useCursor.subscribe(({ x, source }) => {
      if (source !== "map") return;
      applyingMapCursor = true;
      const left = x === undefined ? -10 : u.valToPos(x, "x");
      (u.setCursor as SetCursor)({ left, top: u.over.clientHeight / 2 }, true, false);
      applyingMapCursor = false;
    });
    return () => {
      unsubscribe();
      over.removeEventListener("pointerdown", touch);
      over.removeEventListener("pointermove", touch);
      u.destroy();
      plot.current = null;
    };
    // Rebuilt when the series set, formats or theme change; data and size update in place.
  }, [ready, seriesCount, colorKey, themeKey, formatX, formatY, invertY, zoneKey]);

  useEffect(() => plot.current?.redraw(), [laps]);

  useEffect(() => plot.current?.setData(data), [data]);
  // A new Baseline length re-ranges the x-axis.
  useEffect(() => {
    const u = plot.current;
    if (u) u.setData(u.data);
  }, [props.xMax]);
  useEffect(() => {
    if (ready) plot.current?.setSize(size);
  }, [ready, size]);

  const onKeyDown = (e: KeyboardEvent) => {
    const u = plot.current;
    if (!u) return;
    const w = u.over.clientWidth;
    const step = Math.max(1, w / 100) * (e.shiftKey ? 10 : 1);
    const now = u.cursor.left ?? -1;
    let left: number;
    if (e.key === "ArrowLeft") left = Math.max(0, (now < 0 ? w : now) - step);
    else if (e.key === "ArrowRight") left = Math.min(w - 1, (now < 0 ? 0 : now) + step);
    else if (e.key === "Home") left = 0;
    else if (e.key === "End") left = w - 1;
    else return;
    e.preventDefault();
    (u.setCursor as SetCursor)({ left, top: u.over.clientHeight / 2 }, true, true);
  };

  return (
    <div
      ref={host}
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuetext={valueText ?? ""}
      onKeyDown={onKeyDown}
      className="h-full w-full overflow-hidden rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-foreground"
    />
  );
}
