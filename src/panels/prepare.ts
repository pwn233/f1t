// Chart data: smoothing, unit conversion, x by Distance or Moving time, min/max downsampling
// (SPEC §9: about 2 points per pixel per file; the readout uses full data).
import type { Activity } from "@/fit/model";
import type { XAxis } from "@/store/settings";
import type { ChartMetric, DisplayUnit } from "./units";

/** One file's line at full resolution: x non-decreasing, y NaN where there's no value. */
export interface Line {
  x: Float64Array;
  y: Float64Array;
}

/** Centred rolling mean over a time window in seconds; NaN values are skipped, not spread. */
export function smooth(time: Float64Array, values: Float64Array, windowSec: number): Float64Array {
  if (windowSec <= 0) return values;
  const half = windowSec / 2;
  const out = new Float64Array(values.length).fill(NaN);
  let lo = 0;
  let hi = 0;
  let sum = 0;
  let count = 0;
  for (let i = 0; i < values.length; i++) {
    while (hi < values.length && time[hi]! <= time[i]! + half) {
      if (!Number.isNaN(values[hi]!)) {
        sum += values[hi]!;
        count++;
      }
      hi++;
    }
    while (time[lo]! < time[i]! - half) {
      if (!Number.isNaN(values[lo]!)) {
        sum -= values[lo]!;
        count--;
      }
      lo++;
    }
    if (!Number.isNaN(values[i]!) && count) out[i] = sum / count;
  }
  return out;
}

/** The x value of each record: distance in display units, or Moving time in seconds. */
export function xValues(a: Activity, axis: XAxis, distance: DisplayUnit): Float64Array {
  const d = a.series.metrics.distance;
  if (axis === "time" || !d) return a.series.moving;
  return d.map(distance.convert);
}

export function buildLine(
  a: Activity,
  metric: ChartMetric,
  axis: XAxis,
  smoothingSec: number,
  unit: DisplayUnit,
  distance: DisplayUnit,
): Line | undefined {
  return buildLineFrom(a, a.series.metrics[metric], axis, smoothingSec, unit, distance);
}

/** As buildLine, for any per-record column (extra field charts). */
export function buildLineFrom(
  a: Activity,
  raw: Float64Array | undefined,
  axis: XAxis,
  smoothingSec: number,
  unit: DisplayUnit,
  distance: DisplayUnit,
): Line | undefined {
  if (!raw) return undefined;
  const ys = smooth(a.series.time, raw, smoothingSec);
  const xs = xValues(a, axis, distance);
  const x: number[] = [];
  const y: number[] = [];
  let last = -Infinity;
  for (let i = 0; i < xs.length; i++) {
    const xi = xs[i]!;
    if (Number.isNaN(xi) || xi < last) continue; // keep x sorted for joins and lookups
    last = xi;
    x.push(xi);
    y.push(Number.isNaN(ys[i]!) ? NaN : unit.convert(ys[i]!));
  }
  return { x: Float64Array.from(x), y: Float64Array.from(y) };
}

/** Min/max per bucket, in order, so peaks survive: at most 2 points per bucket. */
export function downsample(line: Line, buckets: number): Line {
  const n = line.x.length;
  if (n <= buckets * 2 || n < 2) return line;
  const x0 = line.x[0]!;
  const span = line.x[n - 1]! - x0 || 1;
  const x: number[] = [];
  const y: number[] = [];
  let i = 0;
  for (let b = 0; b < buckets && i < n; b++) {
    const end = x0 + (span * (b + 1)) / buckets;
    let minI = -1;
    let maxI = -1;
    const start = i;
    while (i < n && (line.x[i]! <= end || b === buckets - 1)) {
      const v = line.y[i]!;
      if (!Number.isNaN(v)) {
        if (minI < 0 || v < line.y[minI]!) minI = i;
        if (maxI < 0 || v > line.y[maxI]!) maxI = i;
      }
      i++;
    }
    if (minI < 0) {
      // a gap: keep one NaN so the line breaks here
      if (i > start) {
        x.push(line.x[start]!);
        y.push(NaN);
      }
      continue;
    }
    for (const k of minI === maxI ? [minI] : [Math.min(minI, maxI), Math.max(minI, maxI)]) {
      x.push(line.x[k]!);
      y.push(line.y[k]!);
    }
  }
  return { x: Float64Array.from(x), y: Float64Array.from(y) };
}

/** uPlot data: one shared x (the union) and a y series per line, null where a line has no point. */
export function joinLines(lines: (Line | undefined)[]): [number[], ...(number | null)[][]] {
  const xs = new Set<number>();
  for (const l of lines) if (l) for (const v of l.x) xs.add(v);
  const x = [...xs].sort((a, b) => a - b);
  const index = new Map(x.map((v, i) => [v, i]));
  const ys = lines.map((l) => {
    const col: (number | null)[] = new Array(x.length).fill(null);
    if (l)
      l.x.forEach((v, i) => {
        const y = l.y[i]!;
        col[index.get(v)!] = Number.isNaN(y) ? null : y;
      });
    return col;
  });
  return [x, ...ys];
}

/** The line's value nearest to x, or undefined outside its range or in a gap. */
export function valueAt(line: Line, x: number): number | undefined {
  const n = line.x.length;
  if (!n || x < line.x[0]! || x > line.x[n - 1]!) return undefined;
  let lo = 0;
  let hi = n - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (line.x[mid]! < x) lo = mid + 1;
    else hi = mid;
  }
  const i = lo > 0 && x - line.x[lo - 1]! < line.x[lo]! - x ? lo - 1 : lo;
  const v = line.y[i]!;
  return Number.isNaN(v) ? undefined : v;
}

/** Lap starts as x values (Lap lines, SPEC §4): only when the activity has 2+ laps. */
export function lapXs(a: Activity, axis: XAxis, distance: DisplayUnit): number[] {
  if (a.laps.length < 2) return [];
  const xs = xValues(a, axis, distance);
  const t = a.series.time;
  return a.laps.slice(1).map((lap) => {
    let i = 0;
    while (i < t.length - 1 && t[i]! < lap.start) i++;
    return xs[i]!;
  });
}

/** The activity's last x: its length by Distance or Moving time. */
export function lastX(a: Activity, axis: XAxis, distance: DisplayUnit): number {
  const xs = xValues(a, axis, distance);
  for (let i = xs.length - 1; i >= 0; i--) if (!Number.isNaN(xs[i]!)) return xs[i]!;
  return 0;
}

/** Drop the part of a line beyond the Baseline's length (Cropped, SPEC §3). */
export function cropLine(line: Line, xMax: number): Line {
  let n = line.x.length;
  while (n > 0 && line.x[n - 1]! > xMax) n--;
  return n === line.x.length ? line : { x: line.x.subarray(0, n), y: line.y.subarray(0, n) };
}

/** How far each file runs beyond the Baseline (0 when it doesn't), in x units. */
export function overhang(lengths: number[], baseLength: number): number[] {
  // Ignore sub-0.5% differences: the same ride twice shouldn't read as cropped.
  return lengths.map((len) => (len - baseLength > baseLength * 0.005 ? len - baseLength : 0));
}

/** Distance needs every file to have one; otherwise all files align on Moving time (SPEC §3). */
export function alignAxis(activities: Activity[], axis: XAxis): XAxis {
  return activities.every((a) => a.series.metrics.distance) ? axis : "time";
}
