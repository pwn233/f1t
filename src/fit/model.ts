// f1t's own activity model (SPEC §10): columnar, decoder-agnostic, transferable from a Worker.
// See GLOSSARY.md for Activity, Session, Stat, Computed stat, Moving time and Metric.

/** Per-record metrics f1t charts. Each column is NaN where a record has no value. */
export const METRICS = [
  "distance",
  "speed",
  "altitude",
  "heartRate",
  "power",
  "cadence",
  "temperature",
  "grade",
  "lat",
  "lon",
] as const;
export type MetricKey = (typeof METRICS)[number];

/** Any other numeric record field, including developer fields. */
export interface ExtraSeries {
  key: string;
  units?: string;
  values: Float64Array;
}

export interface Series {
  length: number;
  /** Seconds since the session start (wall clock, includes pauses). */
  time: Float64Array;
  /** Cumulative Moving time in seconds: what the Time alignment uses. */
  moving: Float64Array;
  /** Only metrics with at least one value are present. */
  metrics: Partial<Record<MetricKey, Float64Array>>;
  extra: ExtraSeries[];
  /** True when distance was derived from GPS or speed because records had none. */
  distanceComputed: boolean;
}

/** A Stat: the device's value, or a Computed stat (`computed: true`, shown with "≈"). */
export interface Stat {
  value: number;
  computed: boolean;
}

export const STAT_KEYS = [
  "distance",
  "movingTime",
  "elapsedTime",
  "timerTime",
  "avgSpeed",
  "maxSpeed",
  "ascent",
  "descent",
  "avgHeartRate",
  "maxHeartRate",
  "avgPower",
  "normalizedPower",
  "avgCadence",
  "calories",
  "avgTemperature",
] as const;
export type StatKey = (typeof STAT_KEYS)[number];
/** Missing, or zero where zero is implausible, means absent. */
export type Stats = Partial<Record<StatKey, Stat>>;

export interface Lap {
  /** Seconds since the session start. */
  start: number;
  elapsedTime?: number;
  timerTime?: number;
  distance?: number;
  avgSpeed?: number;
  maxSpeed?: number;
  avgHeartRate?: number;
  maxHeartRate?: number;
  avgPower?: number;
  avgCadence?: number;
  ascent?: number;
  descent?: number;
}

/** Timer stopped from `start` to `end`, seconds since the session start. */
export interface Pause {
  start: number;
  end: number;
}

export interface ZoneTimes {
  /** Seconds in each zone. */
  seconds: number[];
  /** Upper boundary of each zone (bpm or W). */
  highBoundaries: number[];
}

/** One Session of a FIT file, as f1t shows it. A multisport file yields several. */
export interface Activity {
  sport: string;
  subSport?: string;
  /** Unix ms of the session start. */
  startTime: number;
  /** Local time minus UTC, in minutes, when the file says. */
  utcOffsetMin?: number;
  /** 0-based position among the file's sessions, and their count. */
  sessionIndex: number;
  sessionCount: number;
  series: Series;
  laps: Lap[];
  pauses: Pause[];
  stats: Stats;
  zones?: { heartRate?: ZoneTimes; power?: ZoneTimes };
}

export interface Device {
  name?: string;
  manufacturer?: string;
  serialNumber?: number;
  softwareVersion?: number;
}

export interface MessageCount {
  name: string;
  count: number;
}

/** Lasting problems with an opened file, shown as a row ⚠ (SPEC §7). */
export type FileIssue = { kind: "truncated"; endsAt: number } | { kind: "checksum" };

export interface DecodedFile {
  activities: Activity[];
  device: Device;
  issues: FileIssue[];
  /** Every decoded message by name and count, unmapped ones as "unknown_<num>" (Details › Raw). */
  messages: MessageCount[];
}

/** Why a file was rejected (SPEC §7 toasts). */
export type DecodeError =
  | { kind: "not-fit" }
  | { kind: "not-activity"; fileType: string }
  | { kind: "empty" }
  | { kind: "unreadable"; detail: string };

export type DecodeResult = { ok: true; file: DecodedFile } | { ok: false; error: DecodeError };

/** Every ArrayBuffer in a result, to transfer (not copy) it out of the Worker. */
export function transferables(result: DecodeResult): ArrayBuffer[] {
  if (!result.ok) return [];
  const out: ArrayBuffer[] = [];
  for (const a of result.file.activities) {
    const s = a.series;
    const cols = [s.time, s.moving, ...Object.values(s.metrics), ...s.extra.map((e) => e.values)];
    for (const c of cols) if (c) out.push(c.buffer as ArrayBuffer);
  }
  return out;
}
