import { indexAtX } from "@/map/track";
import { useCursor } from "@/panels/cursor";
import { MAP_COLOR_VARS, type MapTrack } from "./map-types";

const DASH = ["", "8 5", "2 4", "10 4 2 4"];

/**
 * Tracks on a blank background, for devices without WebGL2 (SPEC §5). Equirectangular
 * projection scaled by cos(latitude); follows the shared cursor.
 */
export function TrackSvg({
  tracks,
  single,
  note,
}: {
  tracks: MapTrack[];
  single: boolean;
  note: string;
}) {
  const cursor = useCursor((s) => s.x);
  const all = tracks.map((t) => t.track);
  let w = Infinity;
  let e = -Infinity;
  let s = Infinity;
  let n = -Infinity;
  for (const t of all)
    for (let i = 0; i < t.lon.length; i++) {
      w = Math.min(w, t.lon[i]!);
      e = Math.max(e, t.lon[i]!);
      s = Math.min(s, t.lat[i]!);
      n = Math.max(n, t.lat[i]!);
    }
  const k = Math.cos((((s + n) / 2) * Math.PI) / 180);
  const spanX = Math.max((e - w) * k, 1e-9);
  const spanY = Math.max(n - s, 1e-9);
  const scale = 1000 / Math.max(spanX, spanY);
  const px = (lon: number) => (lon - w) * k * scale;
  const py = (lat: number) => (n - lat) * scale;
  const vbW = spanX * scale;
  const vbH = spanY * scale;
  const pad = 30;

  return (
    <div className="relative h-full w-full">
      <svg
        role="img"
        aria-label={note}
        viewBox={`${-pad} ${-pad} ${vbW + pad * 2} ${vbH + pad * 2}`}
        className="h-full w-full"
        preserveAspectRatio="xMidYMid meet"
      >
        {tracks.map((t) => {
          const points = Array.from(
            t.track.lon,
            (lon, i) => `${px(lon).toFixed(1)},${py(t.track.lat[i]!).toFixed(1)}`,
          ).join(" ");
          const color = single ? "var(--foreground)" : `var(${MAP_COLOR_VARS[t.slot]})`;
          const i = cursor === undefined ? -1 : indexAtX(t.track, cursor);
          return (
            <g key={t.id}>
              <polyline
                points={points}
                fill="none"
                stroke="var(--background)"
                strokeWidth={10}
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
              />
              <polyline
                points={points}
                fill="none"
                stroke={color}
                strokeWidth={3.5}
                strokeDasharray={single ? "" : DASH[t.slot]}
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
              />
              {i >= 0 && (
                <circle
                  cx={px(t.track.lon[i]!)}
                  cy={py(t.track.lat[i]!)}
                  r={9}
                  fill={color}
                  stroke="var(--background)"
                  strokeWidth={3}
                  data-testid="svg-cursor"
                />
              )}
            </g>
          );
        })}
      </svg>
      <p className="absolute bottom-1 left-1 rounded-sm bg-background px-1.5 text-xs text-muted-foreground">
        {note}
      </p>
    </div>
  );
}
