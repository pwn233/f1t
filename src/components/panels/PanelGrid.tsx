import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useT } from "@/i18n/useT";
import { columnsFor, defaultLayout, rowHeightFor, type PanelId } from "@/panels/layout";
import { CHART_METRICS, type ChartMetric } from "@/panels/units";
import { baselineOf, visibleFiles } from "@/panels/visible";
import { useFiles } from "@/store/files";
import { ChartPanel } from "./ChartPanel";
import { DetailsPanel } from "./DetailsPanel";
import { Panel, Placeholder } from "./Panel";
import { SummaryPanel } from "./SummaryPanel";
import { ZonesPanel } from "./ZonesPanel";

const isChart = (id: PanelId): id is ChartMetric =>
  (CHART_METRICS as readonly string[]).includes(id);

/** The panel grid in its default Layout for the container's width (SPEC §6). */
export function PanelGrid() {
  const t = useT();
  const files = useFiles((s) => s.files);
  const primaryId = useFiles((s) => s.primaryId);
  const host = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setWidth(Math.floor(e!.contentRect.width)));
    ro.observe(host.current!);
    return () => ro.disconnect();
  }, []);

  const visible = visibleFiles(files);
  const baseline = baselineOf(visible, primaryId);
  const settled = files.every((f) => f.status === "ready");

  let body = null;
  if (settled && !baseline) {
    body = (
      <div className="col-span-full">
        <Placeholder>{t.allHidden}</Placeholder>
      </div>
    );
  } else if (baseline && width > 0) {
    const hasZones = visible.some((f) => f.activity.zones);
    const ids: PanelId[] = ["summary", "map", ...CHART_METRICS, "details"];
    if (hasZones) ids.push("zones");
    // Baseline first, then the other Visible files in list order (compare colours stay per file).
    const ordered = [baseline, ...visible.filter((f) => f !== baseline)];
    body = defaultLayout(width, ids).map(({ id, w, h }) => {
      const style: CSSProperties = { gridColumn: `span ${w}`, gridRow: `span ${h}` };
      if (isChart(id))
        return (
          <ChartPanel
            key={id}
            metric={id}
            files={ordered}
            baseline={baseline}
            baselineIsPrimary={baseline.id === primaryId}
            style={style}
          />
        );
      switch (id) {
        case "summary":
          return <SummaryPanel key={id} files={ordered} style={style} />;
        case "details":
          return <DetailsPanel key={id} files={ordered} style={style} />;
        case "zones":
          return <ZonesPanel key={id} files={ordered} style={style} />;
        default:
          return (
            <Panel key={id} title={t.routeMap} style={style}>
              <Placeholder>{t.routeMapSoon}</Placeholder>
            </Panel>
          );
      }
    });
  }

  const cols = columnsFor(width || 1);
  return (
    <div
      ref={host}
      className="grid grid-flow-row-dense gap-2"
      style={{
        gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
        gridAutoRows: `${rowHeightFor(width || 1)}px`,
      }}
    >
      {body}
    </div>
  );
}
