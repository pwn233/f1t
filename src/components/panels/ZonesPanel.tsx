import { Tip } from "@/components/ui/tooltip";
import { useIsTouchLayout } from "@/hooks/useMediaQuery";
import { useScrollHint } from "@/hooks/useScrollHint";
import type { CSSProperties } from "react";
import { FileDot } from "@/components/files/FileDot";
import type { ZoneTimes } from "@/fit/model";
import { useT } from "@/i18n/useT";
import { formatDuration } from "@/lib/format";
import type { VisibleFile } from "@/panels/visible";
import { cn } from "@/lib/utils";
import { ZONE_VARS } from "@/panels/zones";
import { Panel } from "./Panel";

const BARS = ["bg-file-a", "bg-file-b", "bg-file-c", "bg-file-d"];

function Bars({
  zones,
  slot,
  ink,
  unit,
}: {
  zones: ZoneTimes;
  slot: number;
  ink: boolean;
  unit: string;
}) {
  const total = zones.seconds.reduce((a, b) => a + b, 0) || 1;
  return (
    <ul className="flex flex-col gap-1">
      {zones.seconds.map((s, i) => (
        <li
          key={i}
          className="grid grid-cols-[2.5rem_1fr_4rem] items-center gap-2 text-xs tabular-nums"
        >
          <ZoneLabel n={i + 1} limit={zones.highBoundaries[i]} unit={unit} />
          <span className="h-3 rounded-sm bg-muted">
            <span
              className={cn("block h-full rounded-sm", !ink && BARS[slot])}
              // One file: each zone in its colour on the green → red scale (SPEC §8).
              style={{
                width: `${(s / total) * 100}%`,
                ...(ink && { background: `var(${ZONE_VARS[Math.min(i, ZONE_VARS.length - 1)]})` }),
              }}
            />
          </span>
          <span className="text-right">{formatDuration(s)}</span>
        </li>
      ))}
    </ul>
  );
}

/** Zones (Adaptive, SPEC §4): time in zone from the file's own time_in_zone messages. */
export function ZonesPanel({ files, style }: { files: VisibleFile[]; style?: CSSProperties }) {
  const t = useT();
  const hint = useScrollHint<HTMLElement>();
  const single = files.length === 1;
  const withZones = files.filter((f) => f.activity.zones);
  return (
    <Panel title={t.zones} style={style}>
      <div
        tabIndex={0}
        ref={hint}
        className="scroll-hint rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-foreground flex h-full flex-col gap-3 overflow-y-auto"
      >
        {withZones.map((f) =>
          (["heartRate", "power"] as const).map((kind) => {
            const z = f.activity.zones?.[kind];
            if (!z) return null;
            return (
              <div key={`${f.id}-${kind}`} className="flex flex-col gap-1">
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  {!single && <FileDot slot={f.slot} className="size-4 text-[0.6rem]" />}
                  {kind === "heartRate" ? t.hrZones : t.powerZones}
                </div>
                <Bars
                  zones={z}
                  slot={f.slot}
                  ink={single}
                  unit={kind === "heartRate" ? "bpm" : "W"}
                />
              </div>
            );
          }),
        )}
      </div>
    </Panel>
  );
}

/**
 * A zone's name and upper limit (SPEC §8): the limit is a tooltip on desktop and inline text on
 * phone and tablet; screen readers always get it.
 */
function ZoneLabel({ n, limit, unit }: { n: number; limit?: number; unit: string }) {
  const touch = useIsTouchLayout();
  const text = limit === undefined ? undefined : `≤ ${limit} ${unit}`;
  const name = (
    <span className="text-muted-foreground">
      Z{n}
      {text && !touch && <span className="sr-only"> {text}</span>}
    </span>
  );
  if (!text) return name;
  if (touch)
    return (
      <span className="flex flex-col leading-tight text-muted-foreground">
        Z{n}
        <span className="text-[0.625rem]">≤{limit}</span>
      </span>
    );
  return <Tip label={text}>{name}</Tip>;
}
