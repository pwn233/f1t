import { useMemo, useState, type CSSProperties } from "react";
import { FileDot, fileLetter } from "@/components/files/FileDot";
import { useIsDark } from "@/hooks/useApplySettings";
import { useT } from "@/i18n/useT";
import type { Messages } from "@/i18n/messages";
import { formatDuration } from "@/lib/format";
import {
  alignAxis,
  buildLineFrom,
  cropLine,
  lapXs,
  lastX,
  overhang,
  valueAt,
} from "@/panels/prepare";
import { displayUnit, distanceUnit, speedMode, type ChartMetric } from "@/panels/units";
import type { VisibleFile } from "@/panels/visible";
import { useSettings } from "@/store/settings";
import { DASHES, FILE_VARS, type ChartSeries } from "./chart-types";
import { TEMPERATURE_BOUNDS_C } from "@/panels/zones";
import { Panel, Placeholder } from "./Panel";

// Bundled with the Viewer chunk (itself lazy): a lazy chart would wait out React's ~300 ms
// Suspense reveal throttle, missing the 0.5 s target for drawing panels (SPEC §9).
import UplotChart from "./UplotChart";

export function chartTitle(metric: ChartMetric, sport: string, t: Messages): string {
  switch (metric) {
    case "speed":
      return speedMode(sport) === "speed" ? t.speed : t.pace;
    case "heartRate":
      return t.heartRate;
    case "altitude":
      return t.elevation;
    case "power":
      return t.power;
    case "cadence":
      return t.cadence;
    case "temperature":
      return t.temperature2;
    case "grade":
      return t.grade;
  }
}

const NOUN: Record<ChartMetric, keyof Messages> = {
  speed: "nounSpeed",
  heartRate: "nounHeartRate",
  altitude: "nounElevation",
  power: "nounPower",
  cadence: "nounCadence",
  temperature: "nounTemperature",
  grade: "nounGrade",
};

/** An extra field chart: any other numeric record field, including developer fields (SPEC §4). */
export interface ExtraField {
  key: string;
  units?: string;
}

const trim = (v: number) =>
  Math.abs(v) >= 100 ? String(Math.round(v)) : String(Math.round(v * 100) / 100);

interface ChartPanelProps {
  /** A core metric chart, or … */
  metric?: ChartMetric;
  /** … an extra field chart. */
  extra?: ExtraField;
  files: VisibleFile[];
  baseline: VisibleFile;
  /** Whether the Baseline is the Primary file (it isn't while the primary is hidden). */
  baselineIsPrimary?: boolean;
  style?: CSSProperties;
}

/** One metric chart (SPEC §4): every Visible file overlaid, readout at the cursor in the header. */
export function ChartPanel({
  metric = "speed",
  extra,
  files,
  baseline,
  baselineIsPrimary = true,
  style,
}: ChartPanelProps) {
  const t = useT();
  const { units, tempUnit, smoothing, xAxis } = useSettings();
  const dark = useIsDark();
  const sport = baseline.activity.sport;
  const yUnit = useMemo(
    () =>
      extra
        ? { unit: extra.units ?? "", convert: (v: number) => v, format: trim }
        : displayUnit(metric, { units, tempUnit, sport }),
    [extra, metric, units, tempUnit, sport],
  );
  const dUnit = useMemo(() => distanceUnit(units), [units]);
  // Distance needs every file to have one; otherwise all files align on Moving time.
  const axis = alignAxis(
    files.map((f) => f.activity),
    xAxis,
  );
  // The Baseline's length sets the x-range; longer files are Cropped (SPEC §3).
  const { lines, over, xMax } = useMemo(() => {
    const max = lastX(baseline.activity, axis, dUnit);
    return {
      xMax: max,
      over: overhang(
        files.map((f) => lastX(f.activity, axis, dUnit)),
        max,
      ),
      lines: files.map((f) => {
        const raw = extra
          ? f.activity.series.extra.find((e) => e.key === extra.key)?.values
          : f.activity.series.metrics[metric];
        const line = buildLineFrom(f.activity, raw, axis, smoothing, yUnit, dUnit);
        return line && f.id !== baseline.id ? cropLine(line, max) : line;
      }),
    };
  }, [files, baseline, extra, metric, axis, smoothing, yUnit, dUnit]);
  const single = files.length === 1;
  const series = useMemo<ChartSeries[]>(
    () =>
      files.map((f, i) => ({
        line: lines[i],
        colorVar: single ? "--chart-accent" : FILE_VARS[f.slot]!,
        dash: single ? undefined : DASHES[f.slot],
      })),
    [files, lines, single],
  );
  // One file's heart rate, power and temperature are coloured by zone (SPEC §8): the file's own
  // zone boundaries, or fixed ranges for temperature. Compare keeps per-file colours.
  const zones = useMemo(() => {
    if (!single || extra) return undefined;
    const own = files[0]!.activity.zones;
    if (metric === "heartRate") return own?.heartRate?.highBoundaries;
    if (metric === "power") return own?.power?.highBoundaries;
    if (metric === "temperature") return TEMPERATURE_BOUNDS_C.map(yUnit.convert);
    return undefined;
  }, [single, extra, files, metric, yUnit]);
  const formatX = useMemo(
    () => (axis === "time" ? formatDuration : (v: number) => (Math.round(v * 10) / 10).toString()),
    [axis],
  );
  const laps = useMemo(() => lapXs(baseline.activity, axis, dUnit), [baseline, axis, dUnit]);
  const [cursor, setCursor] = useState<number | undefined>();

  const title = extra ? extra.key : chartTitle(metric, sport, t);
  const noun = extra ? extra.key : (t[NOUN[metric]] as string);
  if (!lines.some(Boolean)) {
    return (
      <Panel title={title} style={style}>
        <Placeholder>{t.noMetric(noun, !single)}</Placeholder>
      </Panel>
    );
  }

  const readout =
    cursor === undefined
      ? []
      : files.flatMap((f, i) => {
          const v = lines[i] && valueAt(lines[i]!, cursor);
          return v === undefined ? [] : [{ f, text: `${yUnit.format(v)} ${yUnit.unit}` }];
        });
  const lacking = single ? [] : files.filter((_, i) => !lines[i]);
  const baseName = baselineIsPrimary
    ? t.thePrimaryFile
    : t.fileLetterName(fileLetter(baseline.slot));
  const crops = files.flatMap((f, i) =>
    over[i]! > 0 && lines[i]
      ? [
          t.cropped(
            fileLetter(f.slot),
            axis === "time" ? formatDuration(over[i]!) : `${dUnit.format(over[i]!)} ${dUnit.unit}`,
            baseName,
          ),
        ]
      : [],
  );
  const xText =
    cursor === undefined ? "" : `${formatX(cursor)}${axis === "time" ? "" : ` ${dUnit.unit}`}`;

  return (
    <Panel
      title={title}
      style={style}
      aside={
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs tabular-nums">
          {readout.map(({ f, text }) => (
            <span key={f.id} className="inline-flex items-center gap-1 font-medium">
              <FileDot slot={f.slot} ink={single} className="size-4 text-[0.6rem]" />
              {text}
            </span>
          ))}
          {!readout.length && <span className="text-muted-foreground">{yUnit.unit}</span>}
          {lacking.map((f) => (
            <span key={f.id} className="text-muted-foreground">
              {t.lacks(fileLetter(f.slot), noun)}
            </span>
          ))}
        </div>
      }
    >
      <div className="flex h-full flex-col gap-1">
        <div className="min-h-0 flex-1">
          <UplotChart
            series={series}
            formatX={formatX}
            formatY={yUnit.format}
            invertY={yUnit.invert}
            laps={laps}
            zones={zones}
            xMax={xMax}
            onCursor={setCursor}
            label={`${title}. ${t.chartHint}`}
            valueText={[xText, ...readout.map((r) => `${fileLetter(r.f.slot)} ${r.text}`)]
              .filter(Boolean)
              .join(", ")}
            themeKey={dark ? "dark" : "light"}
          />
        </div>
        {crops.map((c) => (
          <p key={c} className="text-xs text-muted-foreground">
            {c}
          </p>
        ))}
      </div>
    </Panel>
  );
}
