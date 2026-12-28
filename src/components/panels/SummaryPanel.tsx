import { Tip } from "@/components/ui/tooltip";
import { useIsTouchLayout } from "@/hooks/useMediaQuery";
import { useScrollHint } from "@/hooks/useScrollHint";
import type { CSSProperties } from "react";
import { FileDot } from "@/components/files/FileDot";
import type { Stat, StatKey } from "@/fit/model";
import { useT } from "@/i18n/useT";
import type { Messages } from "@/i18n/messages";
import { formatDuration } from "@/lib/format";
import {
  displayUnit,
  distanceUnit,
  elevationUnit,
  speedMode,
  type DisplayUnit,
} from "@/panels/units";
import type { VisibleFile } from "@/panels/visible";
import { useSettings } from "@/store/settings";
import { Panel } from "./Panel";

interface Row {
  key: StatKey;
  label: string;
  unit: DisplayUnit;
}

const time: DisplayUnit = { unit: "", convert: (v) => v, format: formatDuration };
const plain = (unit: string): DisplayUnit => ({
  unit,
  convert: (v) => v,
  format: (v) => String(Math.round(v)),
});

/** Summary stats in the SPEC §4 order; a row shows only when some Visible file has it. */
function rows(
  t: Messages,
  sport: string,
  ctx: { units: "metric" | "imperial"; tempUnit: "c" | "f" },
): Row[] {
  const pace = speedMode(sport) !== "speed";
  const speed = displayUnit("speed", { ...ctx, sport });
  const elev = elevationUnit(ctx.units);
  return [
    { key: "distance", label: t.statDistance, unit: distanceUnit(ctx.units) },
    { key: "movingTime", label: t.statMovingTime, unit: time },
    { key: "elapsedTime", label: t.statElapsedTime, unit: time },
    { key: "avgSpeed", label: pace ? t.statAvgPace : t.statAvgSpeed, unit: speed },
    { key: "maxSpeed", label: pace ? t.statMaxPace : t.statMaxSpeed, unit: speed },
    { key: "ascent", label: t.statAscent, unit: elev },
    { key: "descent", label: t.statDescent, unit: elev },
    { key: "avgHeartRate", label: t.statAvgHr, unit: plain("bpm") },
    { key: "maxHeartRate", label: t.statMaxHr, unit: plain("bpm") },
    { key: "avgPower", label: t.statAvgPower, unit: plain("W") },
    { key: "normalizedPower", label: t.statNp, unit: plain("W") },
    { key: "avgCadence", label: t.statAvgCadence, unit: displayUnit("cadence", { ...ctx, sport }) },
    { key: "calories", label: t.statCalories, unit: plain("kcal") },
    {
      key: "avgTemperature",
      label: t.statAvgTemp,
      unit: displayUnit("temperature", { ...ctx, sport }),
    },
  ];
}

function Value({ stat, unit }: { stat: Stat | undefined; unit: DisplayUnit }) {
  const t = useT();
  if (!stat) return <span className="text-muted-foreground">–</span>;
  const v = unit.convert(stat.value);
  return (
    <span className="text-base font-medium tabular-nums">
      {stat.computed && (
        // Desktop: a tooltip; phone and tablet: the footnote under the stats (SPEC §8).
        <Tip label={t.computed}>
          <span className="mr-0.5 text-muted-foreground">
            <span aria-hidden="true">≈</span>
            <span className="sr-only">{t.computed}: </span>
          </span>
        </Tip>
      )}
      {Number.isNaN(v) ? "–" : unit.format(v)}
      {unit.unit && (
        <span className="ml-1 text-xs font-normal text-muted-foreground">{unit.unit}</span>
      )}
    </span>
  );
}

/** Small Δ against the Baseline (SPEC §4 compare), in the row's display unit. */
export function deltaText(
  stat: Stat | undefined,
  base: Stat | undefined,
  unit: DisplayUnit,
): string | undefined {
  if (!stat || !base) return undefined;
  const d = unit.convert(stat.value) - unit.convert(base.value);
  if (Number.isNaN(d)) return undefined;
  const text = unit.format(Math.abs(d));
  const zero = Number(text.replace(/[^0-9.]/g, "")) === 0;
  return zero ? text : `${d > 0 ? "+" : "−"}${text}`;
}

function Delta({ text }: { text: string | undefined }) {
  const t = useT();
  if (!text) return null;
  return <div className="text-xs text-muted-foreground tabular-nums">{t.delta(text)}</div>;
}

/** Summary (SPEC §4): stat tiles for one file; one column per file when comparing, the Baseline first. */
export function SummaryPanel({ files, style }: { files: VisibleFile[]; style?: CSSProperties }) {
  const t = useT();
  const hint = useScrollHint<HTMLElement>();
  const touch = useIsTouchLayout();
  const { units, tempUnit } = useSettings();
  const sport = files[0]!.activity.sport;
  const shown = rows(t, sport, { units, tempUnit }).filter((r) =>
    files.some((f) => f.activity.stats[r.key]),
  );

  if (files.length === 1) {
    const stats = files[0]!.activity.stats;
    return (
      <Panel title={t.summary} style={style}>
        <dl
          tabIndex={0}
          ref={hint}
          className="scroll-hint rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-foreground grid h-full grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))] content-start gap-x-3 gap-y-2 overflow-y-auto"
        >
          {shown.map((r) => (
            <div key={r.key} className="min-w-0">
              <dt className="truncate text-xs text-muted-foreground">{r.label}</dt>
              <dd>
                <Value stat={stats[r.key]} unit={r.unit} />
              </dd>
            </div>
          ))}
          {touch && shown.some((r) => stats[r.key]?.computed) && (
            <p aria-hidden="true" className="col-span-full text-xs text-muted-foreground">
              ≈ {t.computed}
            </p>
          )}
        </dl>
      </Panel>
    );
  }

  return (
    <Panel title={t.summary} style={style}>
      <div
        tabIndex={0}
        ref={hint}
        className="scroll-hint focus-visible:ring-inset h-full overflow-auto rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-foreground"
      >
        <table className="w-full text-left">
          <thead>
            <tr>
              <th scope="col" className="sr-only">
                {t.summary}
              </th>
              {files.map((f) => (
                <th key={f.id} scope="col" className="pb-1 font-normal">
                  <FileDot slot={f.slot} />
                  <span className="sr-only">{f.name}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.map((r) => (
              <tr key={r.key} className="border-t border-border">
                <th scope="row" className="py-1 pr-2 text-xs font-normal text-muted-foreground">
                  {r.label}
                </th>
                {files.map((f, i) => (
                  <td key={f.id} className="py-1 pr-2 whitespace-nowrap">
                    <Value stat={f.activity.stats[r.key]} unit={r.unit} />
                    {i > 0 && (
                      <Delta
                        text={deltaText(
                          f.activity.stats[r.key],
                          files[0]!.activity.stats[r.key],
                          r.unit,
                        )}
                      />
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        {touch && shown.some((r) => files.some((f) => f.activity.stats[r.key]?.computed)) && (
          <p aria-hidden="true" className="pt-1 text-xs text-muted-foreground">
            ≈ {t.computed}
          </p>
        )}
      </div>
    </Panel>
  );
}
