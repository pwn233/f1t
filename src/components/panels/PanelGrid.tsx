import { useEffect, useRef, useState, type ReactNode, type Ref } from "react";
import { GridLayout, type Layout, type ResizeHandleAxis } from "react-grid-layout";
import "react-grid-layout/css/styles.css";
import "react-resizable/css/styles.css";
import { RouteMapPanel } from "@/components/map/RouteMapPanel";
import { useT } from "@/i18n/useT";
import {
  breakpointFor,
  COLS,
  extraField,
  isExtra,
  limits,
  movePanel,
  swapPanels,
  preset,
  readingOrder,
  resizePanel,
  resolveLayout,
  rowHeightFor,
  type Item,
  type PanelKey,
} from "@/panels/layout";
import { CHART_METRICS, type ChartMetric } from "@/panels/units";
import { useIsTouchLayout, useMediaQuery } from "@/hooks/useMediaQuery";
import { cn } from "@/lib/utils";
import { Tip } from "@/components/ui/tooltip";
import { useFiles } from "@/store/files";
import { useLayout } from "@/store/layout";
import { ChartPanel } from "./ChartPanel";
import { HiddenPanelsButton } from "./HiddenPanelsButton";
import { panelIcon } from "./panel-icons";
import { useSwapDrag } from "./useSwapDrag";
import { DetailsPanel } from "./DetailsPanel";
import { PanelEditContext, Placeholder } from "./Panel";
import { PanelSkeletons } from "./PanelSkeletons";
import { SummaryPanel } from "./SummaryPanel";
import { usePanels } from "./usePanels";
import { ZonesPanel } from "./ZonesPanel";

const isChart = (id: PanelKey): id is ChartMetric =>
  (CHART_METRICS as readonly string[]).includes(id);

/** The resize grip: three-line diagonal mark, 44 px touch area, always visible (SPEC §6). */
function grip(label: string) {
  return function GripHandle(axis: ResizeHandleAxis, ref: Ref<HTMLElement>) {
    return (
      <span
        ref={ref as Ref<HTMLSpanElement>}
        className={`grip react-resizable-handle react-resizable-handle-${axis}`}
        aria-hidden="true"
      >
        {/* The tooltip sits on an inner layer: react-resizable clones this outer handle. */}
        <Tip label={label}>
          <span className="absolute inset-0" />
        </Tip>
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

/**
 * The panel grid (SPEC §6): the saved Layout for this width, always editable. Drop a Panel on
 * another to Swap them (useSwapDrag); resize from the corner grip.
 */
export function PanelGrid() {
  const t = useT();
  const files = useFiles((s) => s.files);
  const primaryId = useFiles((s) => s.primaryId);
  const saved = useLayout((s) => s.layouts);
  const save = useLayout((s) => s.save);
  const hide = useLayout((s) => s.hide);
  const { ordered, baseline, shown, extraUnits } = usePanels();
  const host = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const touch = useIsTouchLayout();
  // Reduced motion: a lifted panel follows the finger without growing (SPEC §9).
  const still = useMediaQuery("(prefers-reduced-motion: reduce)");
  const [resizing, setResizing] = useState<{ id: string; w: number; h: number } | null>(null);

  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setWidth(Math.floor(e!.contentRect.width)));
    ro.observe(host.current!);
    return () => ro.disconnect();
  }, []);

  const settled = files.every((f) => f.status === "ready");
  // The breakpoint comes from the width here, not from react-grid-layout's Responsive grid: its
  // own breakpoint state fights a changing layout and loops on every breakpoint crossing (SPEC §6).
  const bp = breakpointFor(width);
  const cols = COLS[bp];
  const items = width ? resolveLayout(saved[bp], shown, bp) : [];
  const commit = (next: readonly Item[]) => save(bp, next);
  const { drag, bind } = useSwapDrag((a, b) => commit(swapPanels(items, a, b, cols)), touch);

  let body: ReactNode = null;
  if (!settled && !baseline) {
    body = <PanelSkeletons width={width} keys={shown} saved={saved[bp]} />;
  } else if (settled && !baseline) {
    body = <Placeholder>{t.allHidden}</Placeholder>;
  } else if (baseline && width > 0) {
    const order = readingOrder(items);
    const isPrimary = baseline.id === primaryId;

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
      <GridLayout
        width={width}
        layout={layout}
        gridConfig={{
          cols,
          rowHeight: rowHeightFor(width),
          margin: [8, 8],
          containerPadding: [0, 0],
        }}
        // Moving is a Swap (useSwapDrag), not react-grid-layout's reflowing drag.
        dragConfig={{ enabled: false }}
        resizeConfig={{
          enabled: true,
          handles: ["se"],
          handleComponent: grip(t.resizeGrip),
          enableUserSelectHack: false,
        }}
        onResizeStart={(_l, item) => item && setResizing({ id: item.i, w: item.w, h: item.h })}
        onResize={(_l, _old, item) => item && setResizing({ id: item.i, w: item.w, h: item.h })}
        onResizeStop={(l) => {
          setResizing(null);
          commit(l as Item[]);
        }}
        // A long-press Lifts a Panel on touch: no text selection or callout under the finger.
        className={cn(touch && "select-none [-webkit-touch-callout:none]")}
      >
        {items.map((it) => {
          const lifted = drag?.id === it.i;
          return (
            <div key={it.i} data-panel={it.i} className={cn(lifted && "z-40")}>
              <div
                className={cn(
                  "h-full rounded-md transition-shadow",
                  lifted && "pointer-events-none shadow-xl",
                  drag?.target === it.i && "ring-2 ring-foreground",
                )}
                style={
                  lifted
                    ? {
                        transform: `translate(${drag.dx}px, ${drag.dy}px)${still ? "" : " scale(1.03)"}`,
                      }
                    : undefined
                }
              >
                <PanelEditContext
                  value={{
                    actions: actions(it),
                    handle: !touch,
                    icon: panelIcon(it.i),
                    size: resizing?.id === it.i ? `${resizing.w}×${resizing.h}` : undefined,
                  }}
                >
                  {panel(it.i)}
                </PanelEditContext>
              </div>
            </div>
          );
        })}
      </GridLayout>
    );
  }

  return (
    <div ref={host} className="flex min-w-0 flex-col gap-2">
      <div ref={bind}>{body}</div>
      {baseline && <HiddenPanelsButton />}
    </div>
  );
}
