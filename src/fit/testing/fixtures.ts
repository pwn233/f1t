// Deterministic FIT fixtures (SPEC §11). `bun run fixtures` writes the small ones to fixtures/;
// a unit test checks the committed bytes still match this generator.
import { BT, FitWriter, wrapFit, type FieldDef } from "./writer";
import { SKY_LANE } from "./sky-lane";

/** 2026-12-26T00:00:00Z (07:00 in Bangkok) in FIT epoch seconds. */
export const T0 = 1_167_177_600;
const SEMI = 2 ** 31 / 180;
const CENTER = { lat: 13.69, lon: 100.75 };
const LOOP_M = 23_500;

const SPORT = { generic: 0, running: 1, cycling: 2, transition: 3 } as const;
const SUB = { generic: 0, indoor_cycling: 6, road: 7 } as const;
const EVENT = { timer: 0 } as const;
const EVENT_TYPE = { start: 0, stop_all: 4 } as const;
const MESG = {
  file_id: 0,
  session: 18,
  lap: 19,
  record: 20,
  event: 21,
  device_info: 23,
  course: 31,
  activity: 34,
  field_description: 206,
  developer_data_id: 207,
  time_in_zone: 216,
} as const;

interface Leg {
  sport: number;
  subSport: number;
  seconds: number;
  gps: boolean;
  hr: boolean;
  power: boolean;
  cadence: boolean;
  temperature: boolean;
  /** Pause the timer at this leg second for `length` seconds. */
  pause?: { at: number; length: number };
  lapEvery?: number;
  /** Auto-laps by distance (metres), like a device set to 5 km laps. */
  lapEveryMeters?: number;
  /** Ride until this distance instead of for `seconds`. */
  untilMeters?: number;
}

interface ActivityOptions {
  legs: Leg[];
  bigEndian?: boolean;
  /** Declare enhanced_speed / enhanced_altitude as 2-element arrays (the ROCKBROS quirk). */
  enhancedArrays?: boolean;
  timeInZone?: boolean;
  /** Write normalized_power = 0 in the session, like devices that don't measure power. */
  zeroNormalizedPower?: boolean;
  /** Leave total_moving_time out of the session. */
  noMovingTime?: boolean;
  /** Follow this route (position and elevation by distance) instead of the test circle. */
  route?: (dist: number) => { lat: number; lon: number; alt: number };
  productName?: string;
}

const FILE_ID: FieldDef[] = [
  { num: 0, type: BT.enum }, // type
  { num: 1, type: BT.uint16 }, // manufacturer
  { num: 2, type: BT.uint16 }, // product
  { num: 3, type: BT.uint32z }, // serial_number
  { num: 4, type: BT.uint32 }, // time_created
  { num: 8, type: BT.string, count: 16 }, // product_name
];
const DEVICE_INFO: FieldDef[] = [
  { num: 253, type: BT.uint32 },
  { num: 0, type: BT.uint8 }, // device_index
  { num: 2, type: BT.uint16 }, // manufacturer
  { num: 3, type: BT.uint32z }, // serial_number
  { num: 4, type: BT.uint16 }, // product
  { num: 5, type: BT.uint16 }, // software_version (scale 100)
  { num: 27, type: BT.string, count: 16 }, // product_name
];
const EVENT_FIELDS: FieldDef[] = [
  { num: 253, type: BT.uint32 },
  { num: 0, type: BT.enum },
  { num: 1, type: BT.enum },
];

function recordFields(enhancedArrays: boolean): FieldDef[] {
  const n = enhancedArrays ? 2 : 1;
  return [
    { num: 253, type: BT.uint32 },
    { num: 0, type: BT.sint32 }, // position_lat
    { num: 1, type: BT.sint32 }, // position_long
    { num: 5, type: BT.uint32 }, // distance (cm)
    { num: 6, type: BT.uint16 }, // speed (mm/s)
    { num: 73, type: BT.uint32, count: n }, // enhanced_speed
    { num: 2, type: BT.uint16 }, // altitude (scale 5, offset 500)
    { num: 78, type: BT.uint32, count: n }, // enhanced_altitude
    { num: 9, type: BT.sint16 }, // grade (scale 100)
    { num: 3, type: BT.uint8 }, // heart_rate
    { num: 4, type: BT.uint8 }, // cadence
    { num: 7, type: BT.uint16 }, // power
    { num: 13, type: BT.sint8 }, // temperature
  ];
}

const SUMMARY: FieldDef[] = [
  { num: 253, type: BT.uint32 },
  { num: 2, type: BT.uint32 }, // start_time
  { num: 7, type: BT.uint32 }, // total_elapsed_time (ms)
  { num: 8, type: BT.uint32 }, // total_timer_time (ms)
  { num: 9, type: BT.uint32 }, // total_distance (cm)
];
const LAP: FieldDef[] = [
  ...SUMMARY,
  { num: 13, type: BT.uint16 }, // avg_speed
  { num: 14, type: BT.uint16 }, // max_speed
  { num: 15, type: BT.uint8 }, // avg_heart_rate
  { num: 16, type: BT.uint8 }, // max_heart_rate
  { num: 19, type: BT.uint16 }, // avg_power
  { num: 21, type: BT.uint16 }, // total_ascent
  { num: 22, type: BT.uint16 }, // total_descent
  { num: 25, type: BT.enum }, // sport
  { num: 254, type: BT.uint16 }, // message_index
];
const SESSION: FieldDef[] = [
  ...SUMMARY,
  { num: 5, type: BT.enum }, // sport
  { num: 6, type: BT.enum }, // sub_sport
  { num: 11, type: BT.uint16 }, // total_calories
  { num: 14, type: BT.uint16 }, // avg_speed
  { num: 15, type: BT.uint16 }, // max_speed
  { num: 16, type: BT.uint8 }, // avg_heart_rate
  { num: 17, type: BT.uint8 }, // max_heart_rate
  { num: 18, type: BT.uint8 }, // avg_cadence
  { num: 20, type: BT.uint16 }, // avg_power
  { num: 22, type: BT.uint16 }, // total_ascent
  { num: 23, type: BT.uint16 }, // total_descent
  { num: 25, type: BT.uint16 }, // first_lap_index
  { num: 26, type: BT.uint16 }, // num_laps
  { num: 34, type: BT.uint16 }, // normalized_power
  { num: 57, type: BT.sint8 }, // avg_temperature
  { num: 59, type: BT.uint32 }, // total_moving_time (ms)
  { num: 254, type: BT.uint16 }, // message_index
];
const ACTIVITY: FieldDef[] = [
  { num: 253, type: BT.uint32 },
  { num: 0, type: BT.uint32 }, // total_timer_time
  { num: 1, type: BT.uint16 }, // num_sessions
  { num: 2, type: BT.enum }, // type (manual)
  { num: 3, type: BT.enum }, // event (activity)
  { num: 4, type: BT.enum }, // event_type (stop)
  { num: 5, type: BT.uint32 }, // local_timestamp
];
const TIME_IN_ZONE: FieldDef[] = [
  { num: 253, type: BT.uint32 },
  { num: 0, type: BT.uint16 }, // reference_mesg
  { num: 1, type: BT.uint16 }, // reference_index
  { num: 2, type: BT.uint32, count: 5 }, // time_in_hr_zone (ms)
  { num: 6, type: BT.uint8, count: 5 }, // hr_zone_high_boundary
];

interface Sample {
  t: number;
  dist: number;
  speed: number;
  alt: number;
  hr: number;
  power: number;
  cadence: number;
  temp: number;
}

class Agg {
  n = 0;
  sum = 0;
  max = -Infinity;
  add(v: number): void {
    this.n++;
    this.sum += v;
    if (v > this.max) this.max = v;
  }
  get avg(): number {
    return this.n ? this.sum / this.n : 0;
  }
}

function summarise(samples: Sample[]) {
  const speed = new Agg();
  const hr = new Agg();
  const power = new Agg();
  const cadence = new Agg();
  const temp = new Agg();
  let ascent = 0;
  let descent = 0;
  samples.forEach((s, i) => {
    speed.add(s.speed);
    hr.add(s.hr);
    power.add(s.power);
    cadence.add(s.cadence);
    temp.add(s.temp);
    if (i > 0) {
      const d = s.alt - samples[i - 1]!.alt;
      if (d > 0) ascent += d;
      else descent -= d;
    }
  });
  const first = samples[0]!;
  const last = samples[samples.length - 1]!;
  return { speed, hr, power, cadence, temp, ascent, descent, first, last };
}

/** Build an activity file: one session per leg, 1 Hz records, timer pauses and laps. */
export function activityFile(opts: ActivityOptions): Uint8Array {
  const w = new FitWriter({ bigEndian: opts.bigEndian });
  const pair = (v: number) => (opts.enhancedArrays ? [v, v] : v);
  const product = opts.productName ?? "f1t fixture";
  w.define(0, MESG.file_id, FILE_ID).write(0, [4, 255, 1, 12345, T0, product]);
  w.define(1, MESG.device_info, DEVICE_INFO).write(1, [T0, 0, 255, 12345, 1, 123, product]);
  w.define(2, MESG.event, EVENT_FIELDS);
  w.define(3, MESG.record, recordFields(opts.enhancedArrays ?? false));
  w.define(4, MESG.lap, LAP);

  let clock = T0;
  let dist = 0;
  let lapIndex = 0;
  const sessions: { leg: Leg; start: number; end: number; samples: Sample[]; laps: number }[] = [];

  for (const leg of opts.legs) {
    const start = clock;
    const samples: Sample[] = [];
    let lapStart = 0;
    const legStartDist = dist;
    let lapDist = dist;
    let laps = 0;
    w.write(2, [clock, EVENT.timer, EVENT_TYPE.start]);
    const closeLap = (endIdx: number) => {
      const lap = samples.slice(lapStart, endIdx);
      if (!lap.length) return;
      const s = summarise(lap);
      const ts = s.last.t;
      w.write(4, [
        ts,
        s.first.t,
        (ts - s.first.t + 1) * 1000,
        lap.length * 1000,
        Math.round((s.last.dist - s.first.dist + s.first.speed) * 100),
        Math.round(s.speed.avg * 1000),
        Math.round(s.speed.max * 1000),
        leg.hr ? Math.round(s.hr.avg) : null,
        leg.hr ? s.hr.max : null,
        leg.power ? Math.round(s.power.avg) : null,
        Math.round(s.ascent),
        Math.round(s.descent),
        leg.sport,
        lapIndex++,
      ]);
      laps++;
      lapStart = endIdx;
    };

    for (
      let i = 0;
      leg.untilMeters !== undefined ? dist - legStartDist < leg.untilMeters : i < leg.seconds;
      i++
    ) {
      if (leg.pause && i === leg.pause.at) {
        w.write(2, [clock, EVENT.timer, EVENT_TYPE.stop_all]);
        clock += leg.pause.length;
        w.write(2, [clock, EVENT.timer, EVENT_TYPE.start]);
      }
      const ride = leg.sport === SPORT.cycling;
      const speed =
        leg.sport === SPORT.transition
          ? 1.2
          : ride
            ? 7 + 1.5 * Math.sin(i / 60)
            : 3 + 0.3 * Math.sin(i / 50);
      dist += speed;
      let alt = 5 + 20 * Math.sin(dist / 1500);
      let grade = (20 / 1500) * Math.cos(dist / 1500) * 100;
      const angle = (dist / LOOP_M) * 2 * Math.PI;
      let lat = CENTER.lat + 0.03 * Math.sin(angle);
      let lon = CENTER.lon + 0.03 * Math.cos(angle);
      if (opts.route) {
        const p = opts.route(dist);
        ({ lat, lon, alt } = p);
        grade = ((opts.route(dist + 10).alt - opts.route(Math.max(0, dist - 10)).alt) / 20) * 100;
      }
      const s: Sample = {
        t: clock,
        dist,
        speed,
        alt,
        hr: 130 + Math.round(15 * Math.sin(i / 400)),
        power: 190 + Math.round(60 * Math.sin(i / 45)),
        cadence: ride
          ? 88 + Math.round(4 * Math.sin(i / 37))
          : 85 + Math.round(3 * Math.sin(i / 41)),
        temp: 29 + Math.round(2 * Math.sin(i / 900)),
      };
      samples.push(s);
      w.write(3, [
        clock,
        leg.gps ? Math.round(lat * SEMI) : null,
        leg.gps ? Math.round(lon * SEMI) : null,
        Math.round(dist * 100),
        Math.round(speed * 1000),
        pair(Math.round(speed * 1000)),
        Math.round((alt + 500) * 5),
        pair(Math.round((alt + 500) * 5)),
        leg.gps ? Math.round(grade * 100) : null,
        leg.hr ? s.hr : null,
        leg.cadence ? s.cadence : null,
        leg.power ? s.power : null,
        leg.temperature ? s.temp : null,
      ]);
      if (leg.lapEvery && (i + 1) % leg.lapEvery === 0) closeLap(i + 1);
      if (leg.lapEveryMeters && dist - lapDist >= leg.lapEveryMeters) {
        closeLap(i + 1);
        lapDist += leg.lapEveryMeters;
      }
      clock++;
    }
    closeLap(samples.length);
    w.write(2, [clock - 1, EVENT.timer, EVENT_TYPE.stop_all]);
    sessions.push({ leg, start, end: clock - 1, samples, laps });
  }

  w.define(5, MESG.session, SESSION);
  let firstLap = 0;
  sessions.forEach(({ leg, start, end, samples, laps }, idx) => {
    const s = summarise(samples);
    const timer = samples.length * 1000;
    w.write(5, [
      end,
      start,
      (end - start + 1) * 1000,
      timer,
      Math.round((s.last.dist - s.first.dist + s.first.speed) * 100),
      leg.sport,
      leg.subSport,
      Math.round(samples.length * 0.2),
      Math.round(s.speed.avg * 1000),
      Math.round(s.speed.max * 1000),
      leg.hr ? Math.round(s.hr.avg) : null,
      leg.hr ? s.hr.max : null,
      leg.cadence ? Math.round(s.cadence.avg) : null,
      leg.power ? Math.round(s.power.avg) : null,
      Math.round(s.ascent),
      Math.round(s.descent),
      firstLap,
      laps,
      opts.zeroNormalizedPower ? 0 : leg.power ? Math.round(s.power.avg * 1.05) : null,
      leg.temperature ? Math.round(s.temp.avg) : null,
      opts.noMovingTime ? null : timer,
      idx,
    ]);
    firstLap += laps;
  });

  if (opts.timeInZone) {
    w.define(6, MESG.time_in_zone, TIME_IN_ZONE);
    const s = sessions[0]!;
    const counts = [0, 0, 0, 0, 0];
    const bounds = [120, 135, 150, 165, 185];
    for (const x of s.samples)
      counts[
        Math.max(
          0,
          bounds.findIndex((b) => x.hr <= b),
        )
      ]!++;
    w.write(6, [s.end, MESG.session, 0, counts.map((c) => c * 1000), bounds]);
  }

  const timer = sessions.reduce((a, s) => a + s.samples.length, 0);
  w.define(7, MESG.activity, ACTIVITY).write(7, [
    clock - 1,
    timer * 1000,
    sessions.length,
    0,
    26,
    1,
    clock - 1 + 7 * 3600,
  ]);
  return w.bytes();
}

const leg = (over: Partial<Leg> & Pick<Leg, "sport" | "seconds">): Leg => ({
  subSport: SUB.generic,
  gps: true,
  hr: true,
  power: false,
  cadence: true,
  temperature: true,
  ...over,
});

/** A road ride with every core metric, a 2-minute pause, 10-minute laps and time in zone. */
export const ride = () =>
  wrapFit(
    activityFile({
      legs: [
        leg({
          sport: SPORT.cycling,
          subSport: SUB.road,
          seconds: 1200,
          power: true,
          pause: { at: 700, length: 120 },
          lapEvery: 600,
        }),
      ],
      timeInZone: true,
    }),
  );

/** A run: GPS, HR and cadence, no power; normalized_power written as 0. */
export const run = () =>
  wrapFit(
    activityFile({
      legs: [leg({ sport: SPORT.running, seconds: 600, temperature: false })],
      zeroNormalizedPower: true,
      noMovingTime: true,
    }),
  );

/** Indoor trainer ride: no GPS, power and cadence. */
export const indoor = () =>
  wrapFit(
    activityFile({
      legs: [
        leg({
          sport: SPORT.cycling,
          subSport: SUB.indoor_cycling,
          seconds: 600,
          gps: false,
          power: true,
        }),
      ],
    }),
  );

export const truncated = () => {
  const full = ride();
  return full.slice(0, Math.floor(full.length * 0.6));
};

export const badChecksum = () =>
  wrapFit(activityFile({ legs: [leg({ sport: SPORT.cycling, seconds: 300 })] }), { badCrc: true });

export const notFit = () =>
  new TextEncoder().encode(
    '<?xml version="1.0"?>\n<gpx version="1.1" creator="f1t fixture"></gpx>\n',
  );

/** A course file (file_id.type = course): f1t rejects it with its type. */
export const course = () => {
  const w = new FitWriter();
  w.define(0, MESG.file_id, FILE_ID).write(0, [6, 255, 1, 12345, T0, "f1t fixture"]);
  w.define(1, MESG.course, [
    { num: 4, type: BT.enum },
    { num: 5, type: BT.string, count: 16 },
  ]).write(1, [SPORT.cycling, "Lake loop"]);
  const rec: FieldDef[] = [
    { num: 253, type: BT.uint32 },
    { num: 0, type: BT.sint32 },
    { num: 1, type: BT.sint32 },
  ];
  w.define(2, MESG.record, rec);
  for (let i = 0; i < 10; i++)
    w.write(2, [T0 + i, Math.round((CENTER.lat + i * 1e-4) * SEMI), Math.round(CENTER.lon * SEMI)]);
  return wrapFit(w.bytes());
};

/** Records using compressed timestamp headers, and no lap, session or activity messages. */
export const compressedTimestamps = () => {
  const w = new FitWriter();
  w.define(0, MESG.file_id, FILE_ID.slice(0, 5)).write(0, [4, 255, 1, 12345, T0]);
  const full: FieldDef[] = [
    { num: 253, type: BT.uint32 },
    { num: 3, type: BT.uint8 },
    { num: 6, type: BT.uint16 },
  ];
  w.define(1, MESG.record, full).write(1, [T0, 100, 3000]);
  w.define(2, MESG.record, full.slice(1));
  for (let i = 1; i <= 40; i++)
    w.writeCompressed(2, (T0 + i) & 0x1f, [100 + (i % 20), 3000 + i * 10]);
  return wrapFit(w.bytes());
};

/** Big-endian with enhanced fields declared as 2-element arrays (the ROCKBROS layout). */
export const bigEndian = () =>
  wrapFit(
    activityFile({
      legs: [leg({ sport: SPORT.cycling, subSport: SUB.road, seconds: 300, cadence: false })],
      bigEndian: true,
      enhancedArrays: true,
    }),
  );

/** One developer field ("Core Temp", °C) on every record. */
export const developerFields = () => {
  const w = new FitWriter();
  w.define(0, MESG.file_id, FILE_ID.slice(0, 5)).write(0, [4, 255, 1, 12345, T0]);
  w.define(1, MESG.developer_data_id, [
    { num: 3, type: BT.uint8 }, // developer_data_index
    { num: 1, type: BT.byte, count: 16 }, // application_id
  ]).write(1, [0, Array.from({ length: 16 }, (_, i) => i + 1)]);
  w.define(2, MESG.field_description, [
    { num: 0, type: BT.uint8 }, // developer_data_index
    { num: 1, type: BT.uint8 }, // field_definition_number
    { num: 2, type: BT.uint8 }, // fit_base_type_id
    { num: 3, type: BT.string, count: 16 }, // field_name
    { num: 8, type: BT.string, count: 8 }, // units
  ]).write(2, [0, 0, BT.uint16, "Core Temp", "C"]);
  w.define(
    3,
    MESG.record,
    [
      { num: 253, type: BT.uint32 },
      { num: 3, type: BT.uint8 },
      { num: 6, type: BT.uint16 },
    ],
    [{ num: 0, size: 2, devIndex: 0, type: BT.uint16 }],
  );
  for (let i = 0; i < 30; i++) w.write(3, [T0 + i, 120 + i, 5000], [37 + (i % 3)]);
  // A manufacturer-specific message (65280) no profile knows: Raw lists it by number.
  w.define(4, 65280, [{ num: 0, type: BT.uint16 }])
    .write(4, [42])
    .write(4, [43]);
  return wrapFit(w.bytes());
};

/** Bike, transition, run, bike: two sessions of the same sport to pick from. */
export const multisport = () =>
  wrapFit(
    activityFile({
      legs: [
        leg({ sport: SPORT.cycling, seconds: 300, power: true }),
        leg({ sport: SPORT.transition, seconds: 60, cadence: false }),
        leg({ sport: SPORT.running, seconds: 300 }),
        leg({ sport: SPORT.cycling, seconds: 240, power: true }),
      ],
    }),
  );

/** 24 hours at 1 Hz; generated at test time, never committed. */
export const longRide = () =>
  wrapFit(activityFile({ legs: [leg({ sport: SPORT.cycling, seconds: 86_400, power: true })] }));

/** The committed fixtures, by file name under fixtures/. */
export const FIXTURES: Record<string, () => Uint8Array> = {
  "ride.fit": ride,
  "run.fit": run,
  "indoor.fit": indoor,
  "truncated.fit": truncated,
  "bad-checksum.fit": badChecksum,
  "not-fit.fit": notFit,
  "course.fit": course,
  "compressed-timestamps.fit": compressedTimestamps,
  "big-endian.fit": bigEndian,
  "developer-fields.fit": developerFields,
  "multisport.fit": multisport,
};

const EARTH_M = 6_371_008.8;
const haversine = (a: readonly [number, number], b: readonly [number, number]) => {
  const r = Math.PI / 180;
  const dLat = (b[1] - a[1]) * r;
  const dLon = (b[0] - a[0]) * r;
  const x =
    Math.sin(dLat / 2) ** 2 + Math.cos(a[1] * r) * Math.cos(b[1] * r) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_M * Math.asin(Math.sqrt(x));
};

/** Position along a closed [lon, lat] loop by distance (wrapping), and a nearly flat elevation. */
export function loopRoute(points: readonly (readonly [number, number])[]) {
  const cum = [0];
  for (let i = 1; i < points.length; i++)
    cum.push(cum[i - 1]! + haversine(points[i - 1]!, points[i]!));
  const length = cum[cum.length - 1]!;
  return {
    length,
    at(dist: number) {
      const d = ((dist % length) + length) % length;
      let i = 1;
      while (i < cum.length - 1 && cum[i]! < d) i++;
      const f = (d - cum[i - 1]!) / (cum[i]! - cum[i - 1]! || 1);
      const [lon0, lat0] = points[i - 1]!;
      const [lon1, lat1] = points[i]!;
      // The lane is flat: a metre or two of gentle rise and fall.
      return {
        lon: lon0 + (lon1 - lon0) * f,
        lat: lat0 + (lat1 - lat0) * f,
        alt: 3 + 1.5 * Math.sin(d / 1800),
      };
    },
  };
}

/**
 * The bundled sample ride (SPEC §11, ticket #17): one lap of the Sky Lane at Suvarnabhumi with
 * every metric, 5 km auto-laps and time in zone. Synthetic; the route geometry is OpenStreetMap's.
 */
export const sampleRide = () => {
  const route = loopRoute(SKY_LANE);
  return wrapFit(
    activityFile({
      legs: [
        leg({
          sport: SPORT.cycling,
          subSport: SUB.road,
          seconds: 0,
          untilMeters: route.length,
          power: true,
          lapEveryMeters: 5000,
        }),
      ],
      timeInZone: true,
      route: route.at,
      productName: "f1t sample",
    }),
  );
};

/** Files shipped with the app, by path under public/. */
export const PUBLIC_FILES: Record<string, () => Uint8Array> = {
  "sample-ride.fit": sampleRide,
};

/** A ride of any length at 1 Hz with every metric (performance checks). */
export const rideOfSeconds = (seconds: number) =>
  wrapFit(
    activityFile({
      legs: [leg({ sport: SPORT.cycling, seconds, power: true, lapEvery: 600 })],
      timeInZone: true,
    }),
  );
