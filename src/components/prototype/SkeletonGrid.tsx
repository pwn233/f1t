// PROTOTYPE (wayfinder ticket #28): what the panel grid shows while a file decodes.
import { useEffect, useRef, useState } from "react";
import { messages } from "@/i18n/messages";
import { useSettings } from "@/store/settings";
import { useLayout } from "@/store/layout";
import {
  breakpointFor,
  COLS,
  DEFAULT_ORDER,
  readingOrder,
  resolveLayout,
  rowHeightFor,
  type PanelKey,
} from "@/panels/layout";
import { protoVariant } from "./variant";

const TITLES: Record<string, (t: (typeof messages)["en"]) => string> = {
  summary: (t) => t.summary,
  map: (t) => t.routeMap,
  details: (t) => t.details,
  zones: (t) => t.zones,
  speed: (t) => t.speed,
  heartRate: (t) => t.heartRate,
  altitude: (t) => t.elevation,
  power: (t) => t.power,
  cadence: (t) => t.cadence,
  temperature: (t) => t.temperature2,
  grade: (t) => t.grade,
};

const shimmer =
  "relative overflow-hidden bg-muted before:absolute before:inset-0 before:-translate-x-full before:animate-[f1t-shimmer_1.4s_infinite] before:bg-gradient-to-r before:from-transparent before:via-background/60 before:to-transparent";

function Body({ id, variant }: { id: PanelKey; variant: "A" | "B" }) {
  const bar = (w: string) => (
    <div
      key={w + Math.random()}
      className={`h-3 rounded-sm ${variant === "A" ? shimmer : "bg-muted"}`}
      style={{ width: w }}
    />
  );
  if (id === "summary")
    return (
      <div className="grid grid-cols-3 gap-x-4 gap-y-3">
        {Array.from({ length: 9 }, (_, i) => (
          <div key={i} className="flex flex-col gap-1.5">
            {bar("60%")}
            {bar("40%")}
          </div>
        ))}
      </div>
    );
  if (id === "details" || id === "zones")
    return <div className="flex flex-col gap-2.5">{["95%", "88%", "92%", "85%"].map(bar)}</div>;
  if (id === "map")
    return <div className={`h-full rounded-sm ${variant === "A" ? shimmer : "bg-muted"}`} />;
  // a chart: axis stubs and a soft wave
  return (
    <div className="flex h-full gap-2">
      <div className="flex w-6 flex-col justify-between py-1">{["100%", "100%"].map(bar)}</div>
      <div className={`flex-1 rounded-sm ${variant === "A" ? shimmer : "bg-muted/60"}`} />
    </div>
  );
}

export function SkeletonGrid() {
  const variant = protoVariant();
  const lang = useSettings((s) => s.lang);
  const saved = useLayout((s) => s.layouts);
  const t = messages[lang];
  const host = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setWidth(Math.floor(e!.contentRect.width)));
    ro.observe(host.current!);
    const timer = setTimeout(() => setShown(true), 150); // no flash on fast loads
    return () => (ro.disconnect(), clearTimeout(timer));
  }, []);

  if (variant === "C")
    return (
      <div ref={host} className="relative h-1">
        {shown && (
          <div className="fixed inset-x-0 top-14 z-40 h-0.5 overflow-hidden bg-muted">
            <div className="h-full w-1/3 animate-[f1t-indeterminate_1.2s_ease-in-out_infinite] bg-foreground" />
          </div>
        )}
      </div>
    );

  const bp = breakpointFor(width);
  const cols = COLS[bp];
  const rowH = rowHeightFor(width);
  const items = width ? readingOrder(resolveLayout(saved[bp], DEFAULT_ORDER, bp)) : [];
  const colW = (width - 8 * (cols - 1)) / cols;
  const height = items.reduce((m, it) => Math.max(m, (it.y + it.h) * (rowH + 8)), 0);
  return (
    <div ref={host} aria-busy="true" className="relative w-full" style={{ height }}>
      {shown &&
        items.map((it) => (
          <section
            key={it.i}
            aria-hidden="true"
            className="absolute flex flex-col gap-2 rounded-md border border-border bg-background p-2.5"
            style={{
              left: it.x * (colW + 8),
              top: it.y * (rowH + 8),
              width: it.w * colW + (it.w - 1) * 8,
              height: it.h * rowH + (it.h - 1) * 8,
            }}
          >
            <h2 className="text-xs font-medium text-muted-foreground">{TITLES[it.i]?.(t) ?? ""}</h2>
            <div className="min-h-0 flex-1">
              <Body id={it.i} variant={variant} />
            </div>
          </section>
        ))}
    </div>
  );
}
