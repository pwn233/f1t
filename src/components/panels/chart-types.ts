import type { Line } from "@/panels/prepare";

export interface ChartSeries {
  line: Line | undefined;
  /** CSS colour variable, e.g. "--file-a" or "--foreground". */
  colorVar: string;
  dash?: number[];
}

export interface UplotChartProps {
  series: ChartSeries[];
  /** Format an x value for ticks and the readout. */
  formatX: (v: number) => string;
  formatY: (v: number) => string;
  invertY?: boolean;
  /** Lap start positions on the x axis. */
  laps: number[];
  /** Right end of the x-axis: the Baseline's length. */
  xMax?: number;
  /** Called with the cursor's x value, or undefined when it leaves the chart. */
  onCursor: (x: number | undefined) => void;
  /** Accessible name and current value for the keyboard-scrubbable chart. */
  label: string;
  valueText?: string;
  /** Changes when the theme changes, so colours are read again. */
  themeKey: string;
  /** PROTOTYPE (#29): upper zone boundaries in display units (single file, HR / power / temperature). */
  zones?: number[];
}

/** One cursor across every chart (SPEC §4). */
export const SYNC_KEY = "f1t";

/** Non-colour cue per file: solid, dashed, dotted, dash-dot (SPEC §8). */
export const DASHES: (number[] | undefined)[] = [undefined, [6, 4], [2, 3], [8, 3, 2, 3]];
export const FILE_VARS = ["--file-a", "--file-b", "--file-c", "--file-d"];
