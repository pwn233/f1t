// What the panel grid shows while a file is read (SPEC §9; chosen in the loading-skeleton
// prototype, wayfinder ticket #28): each panel's frame and title in its Layout position, with
// shimmering stand-ins for its content, so nothing jumps when the real panels arrive.
import { useEffect, useState } from "react";
import { useT } from "@/i18n/useT";
import {
  breakpointFor,
  COLS,
  isExtra,
  readingOrder,
  resolveLayout,
  rowHeightFor,
  type Item,
  type PanelKey,
} from "@/panels/layout";
import { panelTitle } from "./usePanels";
import { panelIcon } from "./panel-icons";

function Icon({ id }: { id: PanelKey }) {
  const I = panelIcon(id);
  return <I className="size-3.5 shrink-0" aria-hidden="true" />;
}

/** Wait this long before showing skeletons, so fast reads never flash them. */
export const SKELETON_DELAY_MS = 150;
const GAP = 8;

// The shimmer is a highlight sweeping across a muted block; still under reduced motion.
const BLOCK =
  "relative overflow-hidden rounded-sm bg-muted motion-safe:before:absolute motion-safe:before:inset-0 motion-safe:before:-translate-x-full motion-safe:before:animate-[f1t-shimmer_1.4s_infinite] motion-safe:before:bg-gradient-to-r motion-safe:before:from-transparent motion-safe:before:via-background/60 motion-safe:before:to-transparent";

const Bar = ({ width }: { width: string }) => <div className={`${BLOCK} h-3`} style={{ width }} />;

function Content({ id }: { id: PanelKey }) {
  if (id === "summary")
    return (
      <div className="grid grid-cols-3 gap-x-4 gap-y-3">
        {Array.from({ length: 9 }, (_, i) => (
          <div key={i} className="flex flex-col gap-1.5">
            <Bar width="60%" />
            <Bar width="40%" />
          </div>
        ))}
      </div>
    );
  if (id === "details" || id === "zones")
    return (
      <div className="flex flex-col gap-2.5">
        {["95%", "88%", "92%", "85%"].map((w) => (
          <Bar key={w} width={w} />
        ))}
      </div>
    );
  if (id === "map") return <div className={`${BLOCK} h-full`} />;
  return (
    <div className="flex h-full gap-2">
      <div className="flex w-6 flex-col justify-between py-1">
        <Bar width="100%" />
        <Bar width="100%" />
      </div>
      <div className={`${BLOCK} flex-1`} />
    </div>
  );
}

interface PanelSkeletonsProps {
  width: number;
  keys: readonly PanelKey[];
  saved: readonly Item[] | undefined;
}

export function PanelSkeletons({ width, keys, saved }: PanelSkeletonsProps) {
  const t = useT();
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setShown(true), SKELETON_DELAY_MS);
    return () => clearTimeout(id);
  }, []);
  if (!shown || !width) return null;

  const bp = breakpointFor(width);
  const cols = COLS[bp];
  const rowH = rowHeightFor(width);
  const colW = (width - GAP * (cols - 1)) / cols;
  const items = readingOrder(resolveLayout(saved, keys, bp));
  const height = Math.max(0, ...items.map((it) => (it.y + it.h) * (rowH + GAP) - GAP));
  return (
    <div data-testid="panel-skeletons" aria-busy="true" className="relative" style={{ height }}>
      {items.map((it) => (
        <div
          key={it.i}
          aria-hidden="true"
          className="absolute flex flex-col gap-2 rounded-md border border-border bg-background p-2.5"
          style={{
            left: it.x * (colW + GAP),
            top: it.y * (rowH + GAP),
            width: it.w * colW + (it.w - 1) * GAP,
            height: it.h * rowH + (it.h - 1) * GAP,
          }}
        >
          <div className="flex min-h-5 items-center gap-1 text-xs font-medium text-muted-foreground">
            <Icon id={it.i} />
            {panelTitle(it.i, "generic", t)}
          </div>
          <div className="min-h-0 flex-1">
            <Content id={isExtra(it.i) ? "speed" : it.i} />
          </div>
        </div>
      ))}
    </div>
  );
}
