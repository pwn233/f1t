// Route map data (SPEC §5): one track per Visible file, x per point for the shared cursor,
// nearest-point lookups both ways.
import type { Feature, LineString } from "geojson";
import type { Activity } from "@/fit/model";
import { xValues } from "@/panels/prepare";
import type { DisplayUnit } from "@/panels/units";
import type { XAxis } from "@/store/settings";

/** Points with a position and an x, x non-decreasing. */
export interface Track {
  lon: Float64Array;
  lat: Float64Array;
  x: Float64Array;
  /** Metres and Moving-time seconds at each point, for the scrub strip readout. */
  distance: Float64Array;
  moving: Float64Array;
}

export function buildTrack(a: Activity, axis: XAxis, distance: DisplayUnit): Track | undefined {
  const { lat, lon, distance: d } = a.series.metrics;
  if (!lat || !lon) return undefined;
  const xs = xValues(a, axis, distance);
  const keep: number[] = [];
  let last = -Infinity;
  for (let i = 0; i < lat.length; i++) {
    if (Number.isNaN(lat[i]!) || Number.isNaN(lon[i]!) || Number.isNaN(xs[i]!) || xs[i]! < last)
      continue;
    last = xs[i]!;
    keep.push(i);
  }
  if (keep.length < 2) return undefined;
  const pick = (src: Float64Array | undefined) =>
    Float64Array.from(keep, (i) => (src ? src[i]! : NaN));
  return {
    lon: pick(lon),
    lat: pick(lat),
    x: pick(xs),
    distance: pick(d),
    moving: pick(a.series.moving),
  };
}

/** [[west, south], [east, north]] around every track, or undefined when there are none. */
export function bounds(
  tracks: (Track | undefined)[],
): [[number, number], [number, number]] | undefined {
  let w = Infinity;
  let s = Infinity;
  let e = -Infinity;
  let n = -Infinity;
  for (const t of tracks) {
    if (!t) continue;
    for (let i = 0; i < t.lon.length; i++) {
      w = Math.min(w, t.lon[i]!);
      e = Math.max(e, t.lon[i]!);
      s = Math.min(s, t.lat[i]!);
      n = Math.max(n, t.lat[i]!);
    }
  }
  return w === Infinity
    ? undefined
    : [
        [w, s],
        [e, n],
      ];
}

/** Index of the point nearest x, or -1 when x is outside the track (it ended earlier). */
export function indexAtX(t: Track, x: number): number {
  const n = t.x.length;
  if (x < t.x[0]! || x > t.x[n - 1]!) return -1;
  let lo = 0;
  let hi = n - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (t.x[mid]! < x) lo = mid + 1;
    else hi = mid;
  }
  return lo > 0 && x - t.x[lo - 1]! < t.x[lo]! - x ? lo - 1 : lo;
}

/** The track point nearest a position (equirectangular distance), across every track. */
export function nearestPoint(
  tracks: (Track | undefined)[],
  lon: number,
  lat: number,
): { track: number; index: number } | undefined {
  const k = Math.cos((lat * Math.PI) / 180);
  let best: { track: number; index: number; d: number } | undefined;
  tracks.forEach((t, ti) => {
    if (!t) return;
    for (let i = 0; i < t.lon.length; i++) {
      const dx = (t.lon[i]! - lon) * k;
      const dy = t.lat[i]! - lat;
      const d = dx * dx + dy * dy;
      if (!best || d < best.d) best = { track: ti, index: i, d };
    }
  });
  return best && { track: best.track, index: best.index };
}

export function lineGeoJSON(t: Track): Feature<LineString> {
  return {
    type: "Feature",
    properties: {},
    geometry: { type: "LineString", coordinates: Array.from(t.lon, (lon, i) => [lon, t.lat[i]!]) },
  };
}

/** MapLibre dash patterns in line widths, per file: solid, dashed, dotted, dash-dot (SPEC §8). */
export const MAP_DASHES: (number[] | undefined)[] = [undefined, [2, 1.2], [0.6, 1], [3, 1, 0.6, 1]];
