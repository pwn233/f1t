// Display units and number formats for panels (SPEC §4 speed vs pace, §8 number formats).
import { formatDuration } from "@/lib/format";
import type { TempUnit, Units } from "@/store/settings";

export const CHART_METRICS = [
  "speed",
  "heartRate",
  "altitude",
  "power",
  "cadence",
  "temperature",
  "grade",
] as const;
export type ChartMetric = (typeof CHART_METRICS)[number];

export interface UnitContext {
  units: Units;
  tempUnit: TempUnit;
  sport: string;
}

/** How a metric is shown: unit label, conversion from the model's SI value, and format. */
export interface DisplayUnit {
  unit: string;
  /** SI → display. Returns NaN for values that can't be shown (e.g. pace while stopped). */
  convert: (v: number) => number;
  format: (v: number) => string;
  /** Pace charts read better with faster (smaller) values on top. */
  invert?: boolean;
}

const M_PER_MI = 1609.344;
const FT_PER_M = 3.28084;

/** Speed (km/h) for cycling and other sports; pace for running, walking, hiking; per 100 m for swimming. */
export function speedMode(sport: string): "speed" | "pace" | "swim" {
  if (sport === "running" || sport === "walking" || sport === "hiking") return "pace";
  if (sport === "swimming") return "swim";
  return "speed";
}

/** Running cadence is stored per leg; runners read steps per minute. */
const stepsPerMinute = (sport: string) => speedMode(sport) === "pace";

const int = (v: number) => String(Math.round(v));
const pace = (v: number) => formatDuration(v);

function paceUnit(metresPer: number, unit: string, minSpeed: number): DisplayUnit {
  return {
    unit,
    convert: (v) => (v >= minSpeed ? metresPer / v : NaN),
    format: pace,
    invert: true,
  };
}

export function displayUnit(metric: ChartMetric, ctx: UnitContext): DisplayUnit {
  const imperial = ctx.units === "imperial";
  switch (metric) {
    case "speed": {
      const mode = speedMode(ctx.sport);
      if (mode === "pace")
        return imperial ? paceUnit(M_PER_MI, "/mi", 0.5) : paceUnit(1000, "/km", 0.5);
      if (mode === "swim")
        return imperial ? paceUnit(91.44, "/100yd", 0.2) : paceUnit(100, "/100m", 0.2);
      return imperial
        ? { unit: "mph", convert: (v) => (v * 3600) / M_PER_MI, format: (v) => v.toFixed(1) }
        : { unit: "km/h", convert: (v) => v * 3.6, format: (v) => v.toFixed(1) };
    }
    case "heartRate":
      return { unit: "bpm", convert: (v) => v, format: int };
    case "altitude":
      return imperial
        ? { unit: "ft", convert: (v) => v * FT_PER_M, format: int }
        : { unit: "m", convert: (v) => v, format: int };
    case "power":
      return { unit: "W", convert: (v) => v, format: int };
    case "cadence":
      return stepsPerMinute(ctx.sport)
        ? { unit: "spm", convert: (v) => v * 2, format: int }
        : { unit: "rpm", convert: (v) => v, format: int };
    case "temperature":
      return ctx.tempUnit === "f"
        ? { unit: "°F", convert: (v) => (v * 9) / 5 + 32, format: int }
        : { unit: "°C", convert: (v) => v, format: int };
    case "grade":
      return { unit: "%", convert: (v) => v, format: (v) => v.toFixed(1) };
  }
}

/** Distance in km or mi, two decimals. */
export function distanceUnit(units: Units): DisplayUnit {
  return units === "imperial"
    ? { unit: "mi", convert: (m) => m / M_PER_MI, format: (v) => v.toFixed(2) }
    : { unit: "km", convert: (m) => m / 1000, format: (v) => v.toFixed(2) };
}

export const elevationUnit = (units: Units) =>
  displayUnit("altitude", { units, tempUnit: "c", sport: "" });
