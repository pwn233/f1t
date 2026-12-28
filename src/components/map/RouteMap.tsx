// The MapLibre route map (lazy chunk, SPEC §5): OpenFreeMap basemap, one cased track per file,
// start/finish markers, a cursor marker per track, two-way sync with the charts.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ExpandIcon, FlagIcon, MinusIcon, PlusIcon, ScanIcon } from "lucide-react";
import { Tip } from "@/components/ui/tooltip";
import { Map as MapLibre, setWorkerUrl, type StyleSpecification } from "maplibre-gl";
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
  const [controls, setControls] = useState<{
    map: MapLibre;
    box: ReturnType<typeof bounds>;
  } | null>(null);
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
        });
      } catch {
        setMode("noGl"); // WebGL2 context creation can still fail
        return;
      }
      const m = map;
      ro.observe(host.current!);
      const casing = themeKey === "dark" ? "#000000" : "#ffffff";
      const colorOf = (slot: number) => (single ? css("--foreground") : css(MAP_COLOR_VARS[slot]!));
      // The toolbar (zoom, fit, markers, full screen) is React, over the map: see below.
      if (interactive) setControls({ map: m, box });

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
        // MapLibre's attribution toggle keeps its aria-label; no native title tooltip (SPEC §8).
        host.current?.querySelector(".maplibregl-ctrl-attrib-button")?.removeAttribute("title");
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
      setControls(null);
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
      {controls && (
        <MapToolbar
          map={controls.map}
          box={controls.box}
          markers={tracks.length}
          onExpand={onExpand}
          labels={labels}
        />
      )}
    </div>
  );
}

interface MapToolbarProps {
  map: MapLibre;
  box: ReturnType<typeof bounds>;
  /** How many tracks have start/finish marker layers (se-0 … se-n). */
  markers: number;
  onExpand?: () => void;
  labels: RouteMapProps["labels"];
}

const TOOL =
  "flex size-8 items-center justify-center text-[#333] hover:bg-black/5 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#333] [&_svg]:size-4.5";

/**
 * The map's controls (SPEC §5), drawn by React over the map so they share the app's icons and
 * tooltips: zoom, fit to tracks, start/finish markers and full screen. White like MapLibre's own
 * controls in both themes.
 */
function MapToolbar({ map, box, markers, onExpand, labels }: MapToolbarProps) {
  const [markersOn, setMarkersOn] = useState(true);
  const group =
    "flex flex-col overflow-hidden rounded-md bg-white shadow-[0_0_0_2px_rgb(0_0_0/0.1)]";
  const tool = (label: string, icon: ReactNode, onClick: () => void, pressed?: boolean) => (
    <Tip label={label} side="left">
      <button
        type="button"
        aria-label={label}
        aria-pressed={pressed}
        className={TOOL}
        onClick={onClick}
      >
        {icon}
      </button>
    </Tip>
  );
  const toggleMarkers = () => {
    const on = !markersOn;
    for (let i = 0; i < markers; i++)
      map.setLayoutProperty(`se-${i}`, "visibility", on ? "visible" : "none");
    setMarkersOn(on);
  };
  return (
    <div className="absolute top-2.5 right-2.5 z-10 flex flex-col gap-2.5">
      <div className={group}>
        {tool(labels.zoomIn, <PlusIcon aria-hidden="true" />, () => map.zoomIn())}
        {tool(labels.zoomOut, <MinusIcon aria-hidden="true" />, () => map.zoomOut())}
      </div>
      <div className={group}>
        {tool(
          labels.fitTracks,
          <ScanIcon aria-hidden="true" />,
          () => box && map.fitBounds(box, { padding: 28 }),
        )}
        {tool(labels.startFinish, <FlagIcon aria-hidden="true" />, toggleMarkers, markersOn)}
        {onExpand && tool(labels.fullScreen, <ExpandIcon aria-hidden="true" />, onExpand)}
      </div>
    </div>
  );
}
