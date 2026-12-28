import { useEffect, useRef, useState, type ReactNode, type Ref } from "react";
import { Responsive, type Layout, type ResizeHandleAxis } from "react-grid-layout";
import "react-grid-layout/css/styles.css";
import "react-resizable/css/styles.css";
import { RouteMapPanel } from "@/components/map/RouteMapPanel";
import { useT } from "@/i18n/useT";
import {
  BREAKPOINTS,
  breakpointFor,
  COLS,
  extraField,
  isExtra,
  limits,
  movePanel,
  preset,
  readingOrder,
  resizePanel,
  resolveLayout,
  rowHeightFor,
  type Item,
  type PanelKey,
} from "@/panels/layout";
import { CHART_METRICS, type ChartMetric } from "@/panels/units";
import { useFiles } from "@/store/files";
import { useLayout } from "@/store/layout";
import { ChartPanel } from "./ChartPanel";
import { DetailsPanel } from "./DetailsPanel";
import { PanelEditContext, Placeholder } from "./Panel";
import { SummaryPanel } from "./SummaryPanel";
import { usePanels } from "./usePanels";
import { ZonesPanel } from "./ZonesPanel";

const isChart = (id: PanelKey): id is ChartMetric =>
  (CHART_METRICS as readonly string[]).includes(id);

/** The resize grip: three-line diagonal mark, 44 px touch area, always visible in edit mode (SPEC §6). */
function grip(label: string) {
  return function GripHandle(axis: ResizeHandleAxis, ref: Ref<HTMLElement>) {
    return (
      <span
        ref={ref as Ref<HTMLSpanElement>}
        className={`grip react-resizable-handle react-resizable-handle-${axis}`}
        title={label}
        aria-hidden="true"
      >
        <svg viewBox="0 0 20 20" width="20" height="20">
          <path
            d="M18 6 L6 18 M18 11 L11 18 M18 16 L16 18"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        </svg>
      </span>
    );
  };
}

/** The panel grid: the saved Layout for this width, editable in Edit mode (SPEC §6). */
export function PanelGrid() {
  const t = useT();
  const files = useFiles((s) => s.files);
  const primaryId = useFiles((s) => s.primaryId);
  const editing = useLayout((s) => s.editing);
  const saved = useLayout((s) => s.layouts);
  const save = useLayout((s) => s.save);
  const hide = useLayout((s) => s.hide);
  const { visible, baseline, shown, extraUnits } = usePanels();
  const host = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setWidth(Math.floor(e!.contentRect.width)));
    ro.observe(host.current!);
    return () => ro.disconnect();
  }, []);

  const settled = files.every((f) => f.status === "ready");
  // react-grid-layout doesn't report the first breakpoint, so derive it from the width (SPEC §6).
  const bp = breakpointFor(width);
  const cols = COLS[bp];

  let body: ReactNode = null;
  if (settled && !baseline) {
    body = <Placeholder>{t.allHidden}</Placeholder>;
  } else if (baseline && width > 0) {
    const items = resolveLayout(saved[bp], shown, bp);
    const order = readingOrder(items);
    // Baseline first, then the other Visible files in list order (compare colours stay per file).
    const ordered = [baseline, ...visible.filter((f) => f !== baseline)];
    const isPrimary = baseline.id === primaryId;
    const commit = (next: readonly Item[]) => save(bp, next);

    const panel = (id: PanelKey): ReactNode => {
      if (isChart(id))
        return (
          <ChartPanel
            metric={id}
            files={ordered}
            baseline={baseline}
            baselineIsPrimary={isPrimary}
          />
        );
      if (isExtra(id)) {
        const key = extraField(id);
        return (
          <ChartPanel
            extra={{ key, units: extraUnits.get(key) }}
            files={ordered}
            baseline={baseline}
            baselineIsPrimary={isPrimary}
          />
        );
      }
      switch (id) {
        case "summary":
          return <SummaryPanel files={ordered} />;
        case "details":
          return <DetailsPanel files={ordered} />;
        case "zones":
          return <ZonesPanel files={ordered} />;
        default:
          return <RouteMapPanel files={ordered} baseline={baseline} />;
      }
    };

    // The ⋯ menu: a non-drag way to move, resize and hide (WCAG 2.5.7).
    const actions = (it: Item) => {
      const at = order.findIndex((o) => o.i === it.i);
      const size = (s: "S" | "M" | "L") => () =>
        commit(resizePanel(items, it.i, preset(s, it.i, cols), cols));
      return [
        {
          label: t.moveEarlier,
          onSelect: () => commit(movePanel(items, it.i, -1, cols)),
          disabled: at === 0,
        },
        {
          label: t.moveLater,
          onSelect: () => commit(movePanel(items, it.i, 1, cols)),
          disabled: at === order.length - 1,
        },
        { label: t.sizeS, onSelect: size("S") },
        { label: t.sizeM, onSelect: size("M") },
        { label: t.sizeL, onSelect: size("L") },
        { label: t.hidePanel, onSelect: () => hide(it.i) },
      ];
    };

    const layout: Layout = items.map((it) => ({
      i: it.i,
      x: it.x,
      y: it.y,
      w: it.w,
      h: it.h,
      ...limits(it.i, cols),
    }));
    body = (
      <Responsive
        width={width}
        breakpoint={bp}
        breakpoints={BREAKPOINTS}
        cols={COLS}
        layouts={{ [bp]: layout }}
        rowHeight={rowHeightFor(width)}
        margin={[8, 8]}
        containerPadding={[0, 0]}
        dragConfig={{
          enabled: editing,
          handle: ".drag-handle",
          threshold: 4,
          enableUserSelectHack: false,
        }}
        resizeConfig={{
          enabled: editing,
          handles: ["se"],
          handleComponent: grip(t.resizeGrip),
          enableUserSelectHack: false,
        }}
        onDragStop={(l) => commit(l as Item[])}
        onResizeStop={(l) => commit(l as Item[])}
        className={editing ? "editing select-none" : undefined}
      >
        {items.map((it) => (
          <div key={it.i} data-panel={it.i}>
            <PanelEditContext
              value={editing ? { size: `${it.w}×${it.h}`, actions: actions(it) } : null}
            >
              {panel(it.i)}
            </PanelEditContext>
          </div>
        ))}
      </Responsive>
    );
  }

  return (
    <div ref={host} className="min-w-0">
      {body}
    </div>
  );
}
