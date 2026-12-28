// The MapLibre route map (lazy chunk, SPEC §5): OpenFreeMap basemap, one cased track per file,
// start/finish markers, a cursor marker per track, two-way sync with the charts.
import { useEffect, useRef, useState } from "react";
import {
  Map as MapLibre,
  NavigationControl,
  setWorkerUrl,
  type IControl,
  type StyleSpecification,
} from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import { bounds, indexAtX, lineGeoJSON, MAP_DASHES, nearestPoint } from "@/map/track";
import { useCursor } from "@/panels/cursor";
import { hasWebGL2, MAP_COLOR_VARS, STYLES, type RouteMapProps } from "./map-types";
import { TrackSvg } from "./TrackSvg";

setWorkerUrl(workerUrl);

const css = (name: string) =>
  getComputedStyle(document.documentElement).getPropertyValue(name).trim();

/** Pointer within this many pixels of a track moves the shared cursor. */
const HOVER_PX = 24;

const ICONS = {
  fit: '<path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2"/>',
  flag: '<path d="M4 22V4a1 1 0 0 1 .4-.8A6 6 0 0 1 8 2c3 0 5 2 7.33 2q2 0 3.67-.67a1 1 0 0 1 1 .92V15a1 1 0 0 1-.4.8A6 6 0 0 1 16 17c-3 0-5-2-8-2a6 6 0 0 0-4 1.53"/>',
  expand: '<path d="m15 15 6 6M15 9l6-6M21 16v5h-5M21 8V3h-5M3 16v5h5M3 21l6-6M3 8V3h5M9 9 3 3"/>',
};

/** A MapLibre control group of icon buttons. */
class ButtonsControl implements IControl {
  private el?: HTMLDivElement;
  private readonly buttons: {
    label: string;
    icon: string;
    onClick: () => void;
    pressed?: () => boolean;
  }[];
  constructor(
    buttons: { label: string; icon: string; onClick: () => void; pressed?: () => boolean }[],
  ) {
    this.buttons = buttons;
  }
  onAdd() {
    const el = document.createElement("div");
    el.className = "maplibregl-ctrl maplibregl-ctrl-group";
    for (const b of this.buttons) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.style.color = "#333"; // MapLibre's controls stay white in both themes; match its icons
      btn.title = b.label;
      btn.setAttribute("aria-label", b.label);
      if (b.pressed) btn.setAttribute("aria-pressed", String(b.pressed()));
      btn.innerHTML = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="margin:auto">${b.icon}</svg>`;
      btn.addEventListener("click", () => {
        b.onClick();
        if (b.pressed) btn.setAttribute("aria-pressed", String(b.pressed()));
      });
      el.appendChild(btn);
    }
    this.el = el;
    return el;
  }
  onRemove() {
    this.el?.remove();
  }
}

/** Load the basemap style; offline or blocked, fall back to a blank background (SPEC §5). */
async function loadStyle(theme: "light" | "dark"): Promise<StyleSpecification | undefined> {
  try {
    const res = await fetch(STYLES[theme]);
    if (!res.ok) return undefined;
    return (await res.json()) as StyleSpecification;
  } catch {
    return undefined;
  }
}

const blankStyle = (): StyleSpecification => ({
  version: 8,
  sources: {},
  layers: [{ id: "background", type: "background", paint: { "background-color": css("--muted") } }],
});

export default function RouteMap(props: RouteMapProps) {
  const { tracks, single, interactive, cooperative, themeKey, onExpand, labels, onReady } = props;
  const ready = useRef(onReady);
  useEffect(() => {
    ready.current = onReady;
  });
  const host = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<"map" | "noGl">(() => (hasWebGL2() ? "map" : "noGl"));
  const [offline, setOffline] = useState(false);
  // Without WebGL2 the SVG fallback is the finished map.
  useEffect(() => {
    if (mode === "noGl") ready.current?.();
  }, [mode]);

  useEffect(() => {
    if (mode !== "map") return;
    let map: MapLibre | undefined;
    let cancelled = false;
    let unsubscribe = () => {};
    const ro = new ResizeObserver(() => map?.resize());

    void loadStyle(themeKey).then((style) => {
      if (cancelled) return;
      setOffline(!style);
      const box = bounds(tracks.map((t) => t.track));
      try {
        map = new MapLibre({
          container: host.current!,
          style: style ?? blankStyle(),
          bounds: box,
          fitBoundsOptions: { padding: 28 },
          interactive,
          cooperativeGestures: interactive && cooperative,
          dragRotate: false,
          pitchWithRotate: false,
          touchPitch: false,
          attributionControl: { compact: true },
          locale: {
            "NavigationControl.ZoomIn": labels.zoomIn,
            "NavigationControl.ZoomOut": labels.zoomOut,
          },
        });
      } catch {
        setMode("noGl"); // WebGL2 context creation can still fail
        return;
      }
      const m = map;
      ro.observe(host.current!);
      const casing = themeKey === "dark" ? "#000000" : "#ffffff";
      const colorOf = (slot: number) => (single ? css("--foreground") : css(MAP_COLOR_VARS[slot]!));
      let markersOn = true;

      if (interactive) {
        m.addControl(new NavigationControl({ showCompass: false }), "top-right");
        m.addControl(
          new ButtonsControl([
            {
              label: labels.fitTracks,
              icon: ICONS.fit,
              onClick: () => box && m.fitBounds(box, { padding: 28 }),
            },
            {
              label: labels.startFinish,
              icon: ICONS.flag,
              pressed: () => markersOn,
              onClick: () => {
                markersOn = !markersOn;
                tracks.forEach((_, i) =>
                  m.setLayoutProperty(`se-${i}`, "visibility", markersOn ? "visible" : "none"),
                );
              },
            },
            ...(onExpand
              ? [{ label: labels.fullScreen, icon: ICONS.expand, onClick: onExpand }]
              : []),
          ]),
          "top-right",
        );
      }

      m.on("load", () => {
        tracks.forEach((t, i) => {
          const color = colorOf(t.slot);
          m.addSource(`t-${i}`, { type: "geojson", data: lineGeoJSON(t.track) });
          m.addLayer({
            id: `casing-${i}`,
            type: "line",
            source: `t-${i}`,
            layout: { "line-join": "round", "line-cap": "round" },
            paint: { "line-color": casing, "line-width": 7 },
          });
          const dash = single ? undefined : MAP_DASHES[t.slot];
          m.addLayer({
            id: `line-${i}`,
            type: "line",
            source: `t-${i}`,
            layout: { "line-join": "round", "line-cap": dash ? "butt" : "round" },
            paint: {
              "line-color": color,
              "line-width": 3.5,
              ...(dash ? { "line-dasharray": dash } : {}),
            },
          });
          const n = t.track.lon.length - 1;
          m.addSource(`se-${i}`, {
            type: "geojson",
            data: {
              type: "FeatureCollection",
              features: [0, n].map((j, k) => ({
                type: "Feature",
                properties: { finish: k === 1 },
                geometry: { type: "Point", coordinates: [t.track.lon[j]!, t.track.lat[j]!] },
              })),
            },
          });
          m.addLayer({
            id: `se-${i}`,
            type: "circle",
            source: `se-${i}`,
            paint: {
              "circle-radius": 5,
              "circle-color": ["case", ["get", "finish"], color, casing],
              "circle-stroke-color": color,
              "circle-stroke-width": 2.5,
            },
          });
        });
        m.addSource("cursor", {
          type: "geojson",
          data: { type: "FeatureCollection", features: [] },
        });
        m.addLayer({
          id: "cursor",
          type: "circle",
          source: "cursor",
          paint: {
            "circle-radius": 6.5,
            "circle-color": ["get", "color"],
            "circle-stroke-color": casing,
            "circle-stroke-width": 2.5,
          },
        });

        const showCursor = (x: number | undefined) => {
          const features =
            x === undefined
              ? []
              : tracks.flatMap((t) => {
                  const j = indexAtX(t.track, x);
                  return j < 0
                    ? []
                    : [
                        {
                          type: "Feature" as const,
                          properties: { color: colorOf(t.slot) },
                          geometry: {
                            type: "Point" as const,
                            coordinates: [t.track.lon[j]!, t.track.lat[j]!],
                          },
                        },
                      ];
                });
          (m.getSource("cursor") as { setData?: (d: unknown) => void } | undefined)?.setData?.({
            type: "FeatureCollection",
            features,
          });
        };
        showCursor(useCursor.getState().x);
        unsubscribe = useCursor.subscribe(({ x }) => showCursor(x));
        ready.current?.();
        host.current?.setAttribute("data-ready", "true");
      });

      // Hover (desktop) or tap (touch drawer) near a track moves the shared cursor.
      if (interactive) {
        const pick = (lngLat: { lng: number; lat: number }, point: { x: number; y: number }) => {
          const hit = nearestPoint(
            tracks.map((t) => t.track),
            lngLat.lng,
            lngLat.lat,
          );
          if (hit) {
            const t = tracks[hit.track]!.track;
            const p = m.project([t.lon[hit.index]!, t.lat[hit.index]!]);
            if (Math.hypot(p.x - point.x, p.y - point.y) <= HOVER_PX) {
              useCursor.getState().set(t.x[hit.index]!, "map");
              return;
            }
          }
          if (useCursor.getState().source === "map") useCursor.getState().set(undefined, "map");
        };
        let frame = 0;
        m.on("mousemove", (e) => {
          cancelAnimationFrame(frame);
          frame = requestAnimationFrame(() => pick(e.lngLat, e.point));
        });
        m.on("click", (e) => pick(e.lngLat, e.point));
        m.on("mouseout", () => {
          if (useCursor.getState().source === "map") useCursor.getState().set(undefined, "map");
        });
      }
    });

    return () => {
      cancelled = true;
      unsubscribe();
      ro.disconnect();
      map?.remove();
    };
  }, [mode, tracks, single, interactive, cooperative, themeKey, onExpand, labels]);

  if (mode === "noGl") return <TrackSvg tracks={tracks} single={single} note={labels.noWebgl} />;
  return (
    <div className="relative h-full w-full">
      <div ref={host} className="h-full w-full overflow-hidden rounded-sm" data-testid="maplibre" />
      {offline && (
        <p className="pointer-events-none absolute bottom-1 left-1 rounded-sm bg-background px-1.5 text-xs text-muted-foreground">
          {labels.noBasemap}
        </p>
      )}
    </div>
  );
}
