import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { FileDot } from "@/components/files/FileDot";
import { Panel, Placeholder } from "@/components/panels/Panel";
import { chartTitle } from "@/components/panels/ChartPanel";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useIsDark } from "@/hooks/useApplySettings";
import { useIsTouchLayout } from "@/hooks/useMediaQuery";
import { useT } from "@/i18n/useT";
import { formatDuration } from "@/lib/format";
import { buildTrack, indexAtX } from "@/map/track";
import { useCursor } from "@/panels/cursor";
import { protoVariant } from "@/components/prototype/variant";
import { afterCharts } from "@/panels/charts-drawn";
import { alignAxis, buildLine, lastX, valueAt } from "@/panels/prepare";
import { CHART_METRICS, displayUnit, distanceUnit, type ChartMetric } from "@/panels/units";
import type { VisibleFile } from "@/panels/visible";
import { useSettings } from "@/store/settings";
import type { MapTrack, RouteMapProps } from "./map-types";

const RouteMap = lazy(() => import("./RouteMap"));

/** True once the element has been on screen: MapLibre loads only then (SPEC §5). */
function useSeen<T extends Element>() {
  const ref = useRef<T>(null);
  // Without IntersectionObserver, load straight away.
  const [seen, setSeen] = useState(() => typeof IntersectionObserver === "undefined");
  useEffect(() => {
    if (seen || !ref.current) return;
    // On screen: start MapLibre once the charts have drawn, at an idle moment (SPEC §9).
    const idle = window.requestIdleCallback ?? ((cb: () => void) => window.setTimeout(cb, 1));
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting))
        void afterCharts().then(() => idle(() => setSeen(true), { timeout: 1000 }));
    });
    io.observe(ref.current);
    return () => io.disconnect();
  }, [seen]);
  return { ref, seen };
}

interface RouteMapPanelProps {
  files: VisibleFile[];
  baseline: VisibleFile;
  style?: CSSProperties;
}

/**
 * Route map panel (SPEC §5). Desktop: interactive in place. Touch: a static preview the page
 * scrolls past; a tap opens the full-screen map drawer with a scrub strip.
 */
export function RouteMapPanel({ files, baseline, style }: RouteMapPanelProps) {
  const t = useT();
  const touch = useIsTouchLayout();
  const dark = useIsDark();
  const { units, xAxis } = useSettings();
  const [open, setOpen] = useState(false);
  const { ref, seen } = useSeen<HTMLDivElement>();
  const dUnit = useMemo(() => distanceUnit(units), [units]);
  const axis = alignAxis(
    files.map((f) => f.activity),
    xAxis,
  );
  const tracks = useMemo<MapTrack[]>(
    () =>
      files.flatMap((f) => {
        const track = buildTrack(f.activity, axis, dUnit);
        return track ? [{ id: f.id, slot: f.slot, track }] : [];
      }),
    [files, axis, dUnit],
  );
  const labels = useMemo<RouteMapProps["labels"]>(
    () => ({
      fitTracks: t.fitTracks,
      startFinish: t.startFinish,
      fullScreen: t.fullScreen,
      zoomIn: t.zoomIn,
      zoomOut: t.zoomOut,
      noWebgl: t.noWebgl,
      noBasemap: t.noBasemap,
    }),
    [t],
  );
  const expand = useCallback(() => setOpen(true), []);
  const single = files.length === 1;
  const themeKey = dark ? "dark" : "light";

  if (!tracks.length) {
    return (
      <Panel title={t.routeMap} style={style}>
        <Placeholder>{t.noMetric(t.nounGps, !single)}</Placeholder>
      </Panel>
    );
  }

  const map = (inDrawer: boolean) => (
    <Suspense fallback={<div className="h-full" />}>
      <RouteMap
        tracks={tracks}
        single={single}
        interactive={inDrawer || !touch}
        cooperative={!inDrawer}
        themeKey={themeKey}
        onExpand={inDrawer ? undefined : expand}
        labels={labels}
      />
    </Suspense>
  );

  return (
    <Panel title={t.routeMap} style={style}>
      <div ref={ref} className="relative h-full">
        {seen && !open && map(false)}
        {touch && (
          <button
            type="button"
            aria-label={t.openMap}
            onClick={expand}
            className="absolute inset-0 rounded-sm focus-visible:ring-2 focus-visible:ring-foreground focus-visible:outline-none"
          />
        )}
      </div>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent
          side={
            touch ? "bottom" : ({ A: "dialog", B: "bottom", C: "rise" } as const)[protoVariant()]
          }
          className={
            touch || protoVariant() === "B"
              ? "h-dvh max-h-dvh gap-2 pb-[env(safe-area-inset-bottom)] sm:max-w-none"
              : protoVariant() === "A"
                ? "h-[88dvh] w-[92vw] gap-2 pb-3"
                : "h-[88dvh] w-[min(1200px,96vw)] gap-2 pb-3"
          }
        >
          <SheetHeader className="pb-0">
            <SheetTitle>{t.routeMap}</SheetTitle>
            <SheetDescription className="sr-only">{t.scrub}</SheetDescription>
          </SheetHeader>
          <div className="min-h-0 flex-1 px-2">{open && map(true)}</div>
          <ScrubStrip files={files} baseline={baseline} axis={axis} />
        </SheetContent>
      </Sheet>
    </Panel>
  );
}

/** The slim strip under the full-screen map: metric, position slider, distance · time · values. */
function ScrubStrip({
  files,
  baseline,
  axis,
}: {
  files: VisibleFile[];
  baseline: VisibleFile;
  axis: "distance" | "time";
}) {
  const t = useT();
  const { units, tempUnit, smoothing } = useSettings();
  const x = useCursor((s) => s.x);
  const setCursor = useCursor((s) => s.set);
  const sport = baseline.activity.sport;
  const available = CHART_METRICS.filter((m) => files.some((f) => f.activity.series.metrics[m]));
  const [metric, setMetric] = useState<ChartMetric>(available[0] ?? "speed");
  const dUnit = useMemo(() => distanceUnit(units), [units]);
  const yUnit = useMemo(
    () => displayUnit(metric, { units, tempUnit, sport }),
    [metric, units, tempUnit, sport],
  );
  const max = lastX(baseline.activity, axis, dUnit);
  const lines = useMemo(
    () => files.map((f) => buildLine(f.activity, metric, axis, smoothing, yUnit, dUnit)),
    [files, metric, axis, smoothing, yUnit, dUnit],
  );
  const baseTrack = useMemo(
    () => buildTrack(baseline.activity, axis, dUnit),
    [baseline, axis, dUnit],
  );
  const at = x !== undefined && baseTrack ? indexAtX(baseTrack, x) : -1;
  const dist = at >= 0 ? baseTrack!.distance[at]! : undefined;
  const time = at >= 0 ? baseTrack!.moving[at]! : undefined;
  const single = files.length === 1;

  return (
    <div className="flex flex-col gap-2 border-t border-border px-4 pt-2 pb-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs tabular-nums">
        <label className="flex items-center gap-1.5">
          <span className="text-muted-foreground">{t.stripMetric}</span>
          <select
            value={metric}
            onChange={(e) => setMetric(e.target.value as ChartMetric)}
            className="h-10 rounded-sm border border-border bg-background px-2"
          >
            {available.map((m) => (
              <option key={m} value={m}>
                {chartTitle(m, sport, t)}
              </option>
            ))}
          </select>
        </label>
        <span>
          {dist === undefined || Number.isNaN(dist)
            ? "–"
            : `${dUnit.format(dUnit.convert(dist))} ${dUnit.unit}`}
        </span>
        <span>{time === undefined ? "–" : formatDuration(time)}</span>
        {x !== undefined &&
          files.map((f, i) => {
            const v = lines[i] && valueAt(lines[i]!, x);
            return v === undefined ? null : (
              <span key={f.id} className="inline-flex items-center gap-1 font-medium">
                <FileDot slot={f.slot} ink={single} className="size-4 text-[0.6rem]" />
                {yUnit.format(v)} {yUnit.unit}
              </span>
            );
          })}
      </div>
      <input
        type="range"
        aria-label={t.scrub}
        min={0}
        max={max}
        step={max / 1000 || 1}
        value={x ?? 0}
        onChange={(e) => setCursor(Number(e.target.value), "map")}
        className="h-10 w-full accent-foreground"
      />
    </div>
  );
}
