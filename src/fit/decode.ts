// The decoder adapter (SPEC §10): fit-file-parser output → f1t's activity model.
// Runs inside the decode Worker; nothing outside src/fit/ sees the parser's shapes.
import FitParser from "fit-file-parser";
import { crc16 } from "./crc";
import type {
  Activity,
  DecodeError,
  DecodeResult,
  Device,
  ExtraSeries,
  FileIssue,
  Lap,
  MessageCount,
  MetricKey,
  Pause,
  Series,
  Stat,
  Stats,
  ZoneTimes,
} from "./model";
import { PROFILE_MESSAGE_NUMBERS } from "./profile-numbers";

type Msg = Record<string, unknown>;

/** Below this speed a record counts as stopped for Moving time (m/s, about 1.8 km/h). */
const MOVING_SPEED = 0.5;
/** A gap between records longer than this is not moving time, even without timer events (s). */
const MAX_MOVING_GAP = 30;
/** Hysteresis for computed ascent and descent (m). */
const CLIMB_THRESHOLD = 2;

const fail = (error: DecodeError): DecodeResult => ({ ok: false, error });

/** A number from a scalar, a FIT array (first element) or a mask object ({ value }). */
export function num(v: unknown): number | undefined {
  if (typeof v === "number") return Number.isFinite(v) ? v : undefined;
  if (Array.isArray(v)) return num(v[0]);
  if (v && typeof v === "object" && "value" in v) return num((v as { value: unknown }).value);
  return undefined;
}

const ms = (v: unknown): number | undefined => (v instanceof Date ? v.getTime() : undefined);
const str = (v: unknown): string | undefined =>
  typeof v === "string" && v ? v : typeof v === "number" ? String(v) : undefined;

/** Header size and declared data size, or null when the bytes are not a FIT file. */
export function readHeader(bytes: Uint8Array): { headerSize: number; dataSize: number } | null {
  if (bytes.length < 12) return null;
  const headerSize = bytes[0]!;
  if (headerSize !== 12 && headerSize !== 14) return null;
  if (String.fromCharCode(bytes[8]!, bytes[9]!, bytes[10]!, bytes[11]!) !== ".FIT") return null;
  if (bytes.length < headerSize) return null;
  const dataSize = new DataView(bytes.buffer, bytes.byteOffset).getUint32(4, true);
  return { headerSize, dataSize };
}

export async function decodeFit(buf: ArrayBuffer): Promise<DecodeResult> {
  const bytes = new Uint8Array(buf);
  const header = readHeader(bytes);
  if (!header) return fail({ kind: "not-fit" });

  const issues: FileIssue[] = [];
  const end = header.headerSize + header.dataSize;
  let input = buf;
  let truncated = false;
  if (bytes.length < end) {
    // fit-file-parser rejects short files; declare only the bytes we have and parse with force.
    truncated = true;
    const copy = bytes.slice();
    new DataView(copy.buffer).setUint32(4, bytes.length - header.headerSize, true);
    input = copy.buffer;
  } else if (bytes.length >= end + 2) {
    const stored = bytes[end]! | (bytes[end + 1]! << 8);
    if (crc16(bytes, 0, end) !== stored) issues.push({ kind: "checksum" });
  }

  let data: Msg;
  try {
    data = (await new FitParser({
      force: true,
      mode: "list",
      includeUnmappedMessages: true,
      speedUnit: "m/s",
      lengthUnit: "m",
      temperatureUnit: "celsius",
    }).parseAsync(input)) as unknown as Msg;
  } catch (e) {
    return fail({ kind: "unreadable", detail: e instanceof Error ? e.message : String(e) });
  }

  const list = (key: string) => (data[key] as Msg[] | undefined) ?? [];
  const messages = (data.messages as Record<string, Msg[]> | undefined) ?? {};
  const fileId = list("file_ids")[0] ?? messages.file_id?.[0];
  const fileType = str(fileId?.type);
  if (!fileType) return fail({ kind: "unreadable", detail: "no file_id message" });
  if (fileType !== "activity") return fail({ kind: "not-activity", fileType });

  const records = list("records").filter((r) => ms(r.timestamp) !== undefined);
  let sessions = list("sessions")
    .filter((s) => ms(s.start_time) !== undefined)
    .sort((a, b) => ms(a.start_time)! - ms(b.start_time)!);
  if (!records.length && !sessions.length) return fail({ kind: "empty" });
  if (!sessions.length) {
    // Truncated or summary-less file: synthesise one session from the records (Garmin cookbook).
    sessions = [
      {
        start_time: records[0]!.timestamp,
        sport: list("sports")[0]?.sport ?? list("laps")[0]?.sport ?? "generic",
      },
    ];
  }

  const ctx: Context = {
    records,
    laps: list("laps"),
    events: list("events"),
    zones: list("time_in_zone"),
    units: devFieldUnits(list("field_descriptions")),
    utcOffsetMin: utcOffset(data.activity as Msg | undefined),
  };
  const activities = buildActivities(sessions, ctx);

  if (truncated) {
    const last = activities[activities.length - 1]!.series;
    issues.unshift({ kind: "truncated", endsAt: last.length ? last.time[last.length - 1]! : 0 });
  }

  return {
    ok: true,
    file: {
      activities,
      device: device(fileId!, list("device_infos")),
      issues,
      messages: messageCounts(messages, list("unmapped_messages")),
    },
  };
}

interface Context {
  records: Msg[];
  laps: Msg[];
  events: Msg[];
  zones: Msg[];
  units: Map<string, string>;
  utcOffsetMin?: number;
}

function buildActivities(sessions: Msg[], ctx: Context): Activity[] {
  const starts = sessions.map((s) => ms(s.start_time)!);
  // Records, laps and events belong to the session whose span they fall in: [start, next start).
  const inSession = (i: number, t: number | undefined) =>
    t !== undefined &&
    (i === 0 || t >= starts[i]!) &&
    (i === sessions.length - 1 || t < starts[i + 1]!);

  let carriedDistance = NaN;
  return sessions.map((session, i) => {
    const start = starts[i]!;
    const recs = ctx.records.filter((r) => inSession(i, ms(r.timestamp)));
    const pauses = timerPauses(
      ctx.events.filter((e) => inSession(i, ms(e.timestamp))),
      start,
    );
    const series = buildSeries(recs, start, pauses, ctx.units, i > 0 ? carriedDistance : 0);
    carriedDistance = lastRaw(recs, "distance") ?? carriedDistance;
    const sessionIndex = num(session.message_index) ?? i;
    return {
      sport: str(session.sport) ?? "generic",
      subSport: str(session.sub_sport),
      startTime: start,
      utcOffsetMin: ctx.utcOffsetMin,
      sessionIndex: i,
      sessionCount: sessions.length,
      series,
      laps: ctx.laps
        .filter((l) => inSession(i, ms(l.start_time) ?? ms(l.timestamp)))
        .map((l) => lap(l, start)),
      pauses,
      stats: stats(session, series, pauses),
      zones: zones(ctx.zones, sessionIndex),
    };
  });
}

function lastRaw(recs: Msg[], key: string): number | undefined {
  for (let i = recs.length - 1; i >= 0; i--) {
    const v = num(recs[i]![key]);
    if (v !== undefined) return v;
  }
  return undefined;
}

const PICK: Record<Exclude<MetricKey, "distance">, (r: Msg) => unknown> = {
  speed: (r) => r.enhanced_speed ?? r.speed,
  altitude: (r) => r.enhanced_altitude ?? r.altitude,
  heartRate: (r) => r.heart_rate,
  power: (r) => r.power,
  cadence: (r) => r.cadence,
  temperature: (r) => r.temperature,
  grade: (r) => r.grade,
  lat: (r) => r.position_lat,
  lon: (r) => r.position_long,
};

/** Record fields that are mapped to a metric, or are bookkeeping rather than something to chart. */
const NOT_EXTRA = new Set([
  "timestamp",
  "position_lat",
  "position_long",
  "distance",
  "speed",
  "enhanced_speed",
  "altitude",
  "enhanced_altitude",
  "heart_rate",
  "power",
  "cadence",
  "temperature",
  "grade",
  "elapsed_time",
  "timer_time",
  "accumulated_power",
  "compressed_accumulated_power",
  "compressed_speed_distance",
  "cycles",
  "total_cycles",
]);

function column(n: number): Float64Array {
  return new Float64Array(n).fill(NaN);
}

function buildSeries(
  recs: Msg[],
  start: number,
  pauses: Pause[],
  units: Map<string, string>,
  distanceBase: number,
): Series {
  const n = recs.length;
  const time = new Float64Array(n);
  const metrics: Series["metrics"] = {};
  const extra = new Map<string, Float64Array>();

  const distance = column(n);
  let hasDistance = false;
  const cols = Object.fromEntries(Object.keys(PICK).map((k) => [k, column(n)])) as Record<
    keyof typeof PICK,
    Float64Array
  >;
  const has = new Set<string>();
  // Multisport files often carry one cumulative distance across sessions: start each at 0.
  const firstRaw = recs.map((r) => num(r.distance)).find((d) => d !== undefined);
  const base =
    !Number.isNaN(distanceBase) && firstRaw !== undefined && firstRaw >= distanceBase
      ? distanceBase
      : 0;

  recs.forEach((r, i) => {
    time[i] = (ms(r.timestamp)! - start) / 1000;
    const d = num(r.distance);
    if (d !== undefined) {
      distance[i] = d - base;
      hasDistance = true;
    }
    for (const key of Object.keys(PICK) as (keyof typeof PICK)[]) {
      const v = num(PICK[key](r));
      if (v !== undefined) {
        cols[key][i] = v;
        has.add(key);
      }
    }
    for (const key in r) {
      if (NOT_EXTRA.has(key)) continue;
      const v = r[key];
      if (typeof v !== "number" || !Number.isFinite(v)) continue;
      let col = extra.get(key);
      if (!col) extra.set(key, (col = column(n)));
      col[i] = v;
    }
  });

  for (const key of has) metrics[key as keyof typeof PICK] = cols[key as keyof typeof PICK];

  let distanceComputed = false;
  if (hasDistance) metrics.distance = distance;
  else if (n > 1 && (metrics.lat || metrics.speed)) {
    metrics.distance = metrics.lat
      ? gpsDistance(metrics.lat, metrics.lon!)
      : integrate(time, metrics.speed!);
    distanceComputed = true;
  }

  return {
    length: n,
    time,
    moving: movingTime(time, metrics.speed, metrics.distance, pauses),
    metrics,
    extra: [...extra].map(([key, values]): ExtraSeries => ({ key, units: units.get(key), values })),
    distanceComputed,
  };
}

const EARTH_M = 6_371_008.8;
function gpsDistance(lat: Float64Array, lon: Float64Array): Float64Array {
  const out = column(lat.length);
  let total = 0;
  let prev = -1;
  for (let i = 0; i < lat.length; i++) {
    if (Number.isNaN(lat[i]!) || Number.isNaN(lon[i]!)) continue;
    if (prev >= 0) {
      const toRad = Math.PI / 180;
      const dLat = (lat[i]! - lat[prev]!) * toRad;
      const dLon = (lon[i]! - lon[prev]!) * toRad;
      const a =
        Math.sin(dLat / 2) ** 2 +
        Math.cos(lat[prev]! * toRad) * Math.cos(lat[i]! * toRad) * Math.sin(dLon / 2) ** 2;
      total += 2 * EARTH_M * Math.asin(Math.min(1, Math.sqrt(a)));
    }
    out[i] = total;
    prev = i;
  }
  return out;
}

function integrate(time: Float64Array, speed: Float64Array): Float64Array {
  const out = column(time.length);
  let total = 0;
  for (let i = 0; i < time.length; i++) {
    if (i > 0 && !Number.isNaN(speed[i]!))
      total += speed[i]! * Math.min(time[i]! - time[i - 1]!, MAX_MOVING_GAP);
    out[i] = total;
  }
  return out;
}

/** Cumulative Moving time: intervals that don't span a pause, aren't long gaps and show motion. */
function movingTime(
  time: Float64Array,
  speed: Float64Array | undefined,
  distance: Float64Array | undefined,
  pauses: Pause[],
): Float64Array {
  const out = new Float64Array(time.length);
  for (let i = 1; i < time.length; i++) {
    const a = time[i - 1]!;
    const b = time[i]!;
    const dt = b - a;
    let moving = dt > 0 && dt <= MAX_MOVING_GAP && !pauses.some((p) => p.start < b && p.end > a);
    if (moving) {
      const v = speed?.[i];
      if (v !== undefined && !Number.isNaN(v)) moving = v >= MOVING_SPEED;
      else if (distance && !Number.isNaN(distance[i]!) && !Number.isNaN(distance[i - 1]!))
        moving = (distance[i]! - distance[i - 1]!) / dt >= MOVING_SPEED;
    }
    out[i] = out[i - 1]! + (moving ? dt : 0);
  }
  return out;
}

const STOP = new Set(["stop", "stop_all", "stop_disable", "stop_disable_all"]);
function timerPauses(events: Msg[], start: number): Pause[] {
  const pauses: Pause[] = [];
  let stoppedAt: number | undefined;
  for (const e of events) {
    if (e.event !== "timer") continue;
    const t = (ms(e.timestamp)! - start) / 1000;
    if (STOP.has(String(e.event_type))) stoppedAt ??= t;
    else if (e.event_type === "start" && stoppedAt !== undefined) {
      if (t > stoppedAt) pauses.push({ start: stoppedAt, end: t });
      stoppedAt = undefined;
    }
  }
  return pauses;
}

function lap(l: Msg, start: number): Lap {
  return {
    start: ((ms(l.start_time) ?? ms(l.timestamp)!) - start) / 1000,
    elapsedTime: num(l.total_elapsed_time),
    timerTime: num(l.total_timer_time),
    distance: num(l.total_distance),
    avgSpeed: num(l.enhanced_avg_speed ?? l.avg_speed),
    maxSpeed: num(l.enhanced_max_speed ?? l.max_speed),
    avgHeartRate: num(l.avg_heart_rate),
    maxHeartRate: num(l.max_heart_rate),
    avgPower: num(l.avg_power),
    avgCadence: num(l.avg_cadence),
    ascent: num(l.total_ascent),
    descent: num(l.total_descent),
  };
}

function finite(col: Float64Array | undefined): number[] {
  if (!col) return [];
  const out: number[] = [];
  for (const v of col) if (!Number.isNaN(v)) out.push(v);
  return out;
}
const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : undefined);
const max = (xs: number[]) => (xs.length ? xs.reduce((a, b) => (b > a ? b : a)) : undefined);

function climbs(alt: number[]): { ascent: number; descent: number } {
  let ascent = 0;
  let descent = 0;
  let anchor = alt[0]!;
  for (const a of alt) {
    if (a - anchor >= CLIMB_THRESHOLD) {
      ascent += a - anchor;
      anchor = a;
    } else if (anchor - a >= CLIMB_THRESHOLD) {
      descent += anchor - a;
      anchor = a;
    }
  }
  return { ascent, descent };
}

/** Normalized power: 30 s rolling mean of power, raised to the 4th, averaged, 4th root. */
export function normalizedPower(time: Float64Array, power: Float64Array): number | undefined {
  if (!time.length || time[time.length - 1]! - time[0]! < 30) return undefined;
  let lo = 0;
  let sum = 0;
  let count = 0;
  let acc = 0;
  let samples = 0;
  for (let hi = 0; hi < time.length; hi++) {
    if (!Number.isNaN(power[hi]!)) {
      sum += power[hi]!;
      count++;
    }
    while (time[hi]! - time[lo]! >= 30) {
      if (!Number.isNaN(power[lo]!)) {
        sum -= power[lo]!;
        count--;
      }
      lo++;
    }
    if (count && time[hi]! - time[0]! >= 29) {
      acc += (sum / count) ** 4;
      samples++;
    }
  }
  return samples ? (acc / samples) ** 0.25 : undefined;
}

function stats(session: Msg, series: Series, pauses: Pause[]): Stats {
  const out: Stats = {};
  const m = series.metrics;
  const n = series.length;
  const set = (
    key: keyof Stats,
    device: unknown,
    computed: () => number | undefined,
    zeroOk = false,
  ) => {
    const pick = (v: number | undefined, isComputed: boolean): Stat | undefined =>
      v === undefined || (!zeroOk && v === 0) ? undefined : { value: v, computed: isComputed };
    const stat = pick(num(device), false) ?? pick(computed(), true);
    if (stat) out[key] = stat;
  };
  const elapsed = n ? series.time[n - 1]! : undefined;
  const moving = n ? series.moving[n - 1]! : undefined;
  const distance = max(finite(m.distance));
  const alt = finite(m.altitude);
  const climb = alt.length > 1 ? climbs(alt) : undefined;

  set("distance", session.total_distance, () => distance);
  set("movingTime", session.total_moving_time, () => moving);
  set("elapsedTime", session.total_elapsed_time, () => elapsed);
  set("timerTime", session.total_timer_time, () =>
    elapsed === undefined ? undefined : elapsed - pauses.reduce((a, p) => a + (p.end - p.start), 0),
  );
  set("avgSpeed", session.enhanced_avg_speed ?? session.avg_speed, () =>
    distance && moving ? distance / moving : undefined,
  );
  set("maxSpeed", session.enhanced_max_speed ?? session.max_speed, () => max(finite(m.speed)));
  set("ascent", session.total_ascent, () => climb?.ascent, true);
  set("descent", session.total_descent, () => climb?.descent, true);
  set("avgHeartRate", session.avg_heart_rate, () => mean(finite(m.heartRate)));
  set("maxHeartRate", session.max_heart_rate, () => max(finite(m.heartRate)));
  set("avgPower", session.avg_power, () => mean(finite(m.power)));
  set("normalizedPower", session.normalized_power, () =>
    m.power ? normalizedPower(series.time, m.power) : undefined,
  );
  set("avgCadence", session.avg_cadence, () => mean(finite(m.cadence)));
  set("calories", session.total_calories, () => undefined);
  set("avgTemperature", session.avg_temperature, () => mean(finite(m.temperature)), true);
  return out;
}

function zoneTimes(seconds: unknown, bounds: unknown): ZoneTimes | undefined {
  if (!Array.isArray(seconds) || !seconds.some((s) => typeof s === "number" && s > 0))
    return undefined;
  return {
    seconds: seconds.map((s) => (typeof s === "number" ? s : 0)),
    highBoundaries: Array.isArray(bounds)
      ? bounds.filter((b): b is number => typeof b === "number")
      : [],
  };
}

function zones(list: Msg[], sessionIndex: number): Activity["zones"] {
  const z = list.find(
    (m) => m.reference_mesg === "session" && num(m.reference_index) === sessionIndex,
  );
  if (!z) return undefined;
  const heartRate = zoneTimes(z.time_in_hr_zone, z.hr_zone_high_boundary);
  const power = zoneTimes(z.time_in_power_zone, z.power_zone_high_boundary);
  return heartRate || power ? { heartRate, power } : undefined;
}

function utcOffset(activity: Msg | undefined): number | undefined {
  const utc = ms(activity?.timestamp);
  const local = ms(activity?.local_timestamp);
  if (utc === undefined || local === undefined) return undefined;
  return Math.round((local - utc) / 60_000 / 15) * 15;
}

function devFieldUnits(descriptions: Msg[]): Map<string, string> {
  const out = new Map<string, string>();
  for (const d of descriptions) {
    const name = str(d.field_name);
    const units = str(d.units);
    if (name && units) out.set(name, units);
  }
  return out;
}

function device(fileId: Msg, infos: Msg[]): Device {
  const creator = infos.find((d) => d.device_index === "creator" || d.device_index === 0);
  const manufacturer = str(fileId.manufacturer) ?? str(creator?.manufacturer);
  return {
    name: str(fileId.product_name) ?? str(creator?.product_name),
    manufacturer,
    serialNumber: num(fileId.serial_number) ?? num(creator?.serial_number),
    softwareVersion: num(creator?.software_version),
  };
}

function messageCounts(messages: Record<string, Msg[]>, unmapped: Msg[]): MessageCount[] {
  const out = Object.entries(messages).map(([name, list]) => ({ name, count: list.length }));
  const unknown = new Map<number, number>();
  for (const m of unmapped) {
    const n = num(m.global_message_number);
    if (n !== undefined && !PROFILE_MESSAGE_NUMBERS.has(n))
      unknown.set(n, (unknown.get(n) ?? 0) + 1);
  }
  for (const [n, count] of unknown) out.push({ name: `unknown_${n}`, count });
  return out;
}
