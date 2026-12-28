// The uPlot chart (lazy chunk, SPEC §9). Shared cursor, keyboard and touch scrubbing, lap lines.
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import uPlot from "uplot";
import "uplot/dist/uPlot.min.css";
import { useCursor } from "@/panels/cursor";
import { markChartDrawn } from "@/panels/charts-drawn";
import { downsample, joinLines } from "@/panels/prepare";
import { SYNC_KEY, type UplotChartProps } from "./chart-types";
import { protoVariant } from "@/components/prototype/variant";

type SetCursor = (opts: { left: number; top: number }, fire?: boolean, pub?: boolean) => void;

const css = (name: string) =>
  getComputedStyle(document.documentElement).getPropertyValue(name).trim();
const FONT = '11px "IBM Plex Mono", "IBM Plex Sans Thai", monospace';

export default function UplotChart(props: UplotChartProps) {
  const { series, formatX, formatY, invertY, laps, label, valueText, themeKey, zones } = props; // eslint-disable-line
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
    // PROTOTYPE (#29)
    const variant = protoVariant();
    const zoneColors = [1, 2, 3, 4, 5].map((i) => css(`--zone-${i}`));
    const accent = css("--chart-accent");
    const bounds = series.length === 1 && zoneKey ? zoneKey.split(",").map(Number) : [];
    const zoneOf = (i: number) => zoneColors[Math.min(i, 4)]!;
    // Hard-edged vertical gradient: the line takes the colour of the zone its value is in.
    const zoneStroke = (u: uPlot) => {
      const { min, max } = u.scales.y;
      if (min === undefined || max === undefined || max <= min) return accent;
      const g = u.ctx.createLinearGradient(
        0,
        u.valToPos(min, "y", true),
        0,
        u.valToPos(max, "y", true),
      );
      let prev = 0;
      bounds.forEach((b, i) => {
        const at = Math.min(1, Math.max(0, (b - min) / (max - min)));
        g.addColorStop(prev, zoneOf(i));
        g.addColorStop(at, zoneOf(i));
        prev = at;
      });
      g.addColorStop(prev, zoneOf(bounds.length));
      g.addColorStop(1, zoneOf(bounds.length));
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
      padding: [16, 6, 0, 0], // PROTOTYPE (#29): a gutter above the plot for lap labels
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
          stroke:
            series.length > 1 || variant === "A"
              ? css(s.colorVar)
              : variant === "B" && bounds.length
                ? zoneStroke
                : accent,
          fill: variant === "C" && series.length === 1 ? `${accent}1f` : undefined,
          width: variant === "A" || series.length > 1 ? 1.5 : 2,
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
        // PROTOTYPE (#29) variant A: faint zone bands under the line.
        drawAxes: [
          (u) => {
            if (variant !== "A" || !bounds.length) return;
            const { min, max } = u.scales.y;
            if (min === undefined || max === undefined) return;
            const ctx = u.ctx;
            ctx.save();
            ctx.globalAlpha = 0.13;
            let lo = min;
            [...bounds, max].forEach((hi, i) => {
              const a = Math.max(lo, min);
              const b = Math.min(hi, max);
              if (b > a) {
                const y1 = u.valToPos(b, "y", true);
                const y2 = u.valToPos(a, "y", true);
                ctx.fillStyle = zoneOf(i);
                ctx.fillRect(u.bbox.left, y1, u.bbox.width, y2 - y1);
              }
              lo = hi;
            });
            ctx.restore();
          },
        ],
        draw: [
          (u) => {
            const xs = latest.current.laps;
            if (!xs.length) return;
            const ctx = u.ctx;
            const dpr = devicePixelRatio;
            ctx.save();
            ctx.strokeStyle = muted;
            ctx.fillStyle = muted;
            ctx.lineWidth = dpr;
            ctx.globalAlpha = 0.55;
            ctx.setLineDash([2 * dpr, 3 * dpr]); // PROTOTYPE (#29): quieter than the data
            ctx.font = FONT.replace("11px", `${Math.round(10 * dpr)}px`);
            xs.forEach((x, i) => {
              const px = Math.round(u.valToPos(x, "x", true)) + 0.5;
              ctx.beginPath();
              ctx.moveTo(px, u.bbox.top);
              ctx.lineTo(px, u.bbox.top + u.bbox.height);
              ctx.stroke();
              ctx.globalAlpha = 1;
              // Label in the gutter above the plot, never on the data.
              ctx.fillText(`L${i + 2}`, px - 6 * dpr, u.bbox.top - 4 * dpr);
              ctx.globalAlpha = 0.55;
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
