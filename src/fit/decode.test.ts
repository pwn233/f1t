import { describe, expect, it } from "vitest";
import { hasFixture, loadFixture, toBuffer } from "@/test/fixtures";
import { decodeFit, normalizedPower, num, readHeader } from "./decode";
import type { DecodedFile, DecodeResult } from "./model";
import { longRide } from "./testing/fixtures";

async function open(name: string): Promise<DecodedFile> {
  const r = await decodeFit(loadFixture(name));
  if (!r.ok) throw new Error(`${name}: ${JSON.stringify(r.error)}`);
  return r.file;
}
const last = (a: Float64Array) => a[a.length - 1]!;

describe("rejections (SPEC §7)", () => {
  it("rejects bytes that are not FIT", async () => {
    expect(await decodeFit(loadFixture("not-fit.fit"))).toEqual({
      ok: false,
      error: { kind: "not-fit" },
    });
    expect(await decodeFit(new ArrayBuffer(0))).toEqual({ ok: false, error: { kind: "not-fit" } });
  });

  it("rejects non-activity files, naming the type", async () => {
    expect(await decodeFit(loadFixture("course.fit"))).toEqual({
      ok: false,
      error: { kind: "not-activity", fileType: "course" },
    });
  });

  it("reports a file the parser cannot read", async () => {
    // A valid header that declares 64 bytes of garbage.
    const bytes = new Uint8Array(loadFixture("ride.fit").slice(0, 14 + 64 + 2));
    new DataView(bytes.buffer).setUint32(4, 64, true);
    bytes.fill(0xee, 14, 78);
    const r = await decodeFit(bytes.buffer);
    expect(r.ok).toBe(false);
    expect((r as Extract<DecodeResult, { ok: false }>).error.kind).toMatch(/unreadable|empty/);
  });
});

describe("a full ride", async () => {
  const file = await open("ride.fit");
  const [a] = file.activities;

  it("yields one cycling activity with every core metric", () => {
    expect(file.activities).toHaveLength(1);
    expect(a!.sport).toBe("cycling");
    expect(a!.subSport).toBe("road");
    expect(Object.keys(a!.series.metrics).sort()).toEqual(
      [
        "altitude",
        "cadence",
        "distance",
        "grade",
        "heartRate",
        "lat",
        "lon",
        "power",
        "speed",
        "temperature",
      ].sort(),
    );
    expect(a!.series.length).toBe(1200);
    expect(a!.series.distanceComputed).toBe(false);
    expect(a!.startTime).toBe(Date.UTC(2026, 11, 26));
    expect(a!.utcOffsetMin).toBe(420);
  });

  it("keeps wall-clock time and Moving time apart across the pause", () => {
    expect(a!.pauses).toEqual([{ start: 700, end: 820 }]);
    expect(last(a!.series.time)).toBe(1319);
    expect(last(a!.series.moving)).toBe(1198);
  });

  it("uses the device's session values, not computed ones", () => {
    expect(a!.stats.distance).toEqual({ value: 8452.59, computed: false });
    expect(a!.stats.movingTime).toEqual({ value: 1200, computed: false });
    expect(a!.stats.elapsedTime).toEqual({ value: 1320, computed: false });
    expect(a!.stats.normalizedPower).toEqual({ value: 202, computed: false });
    expect(a!.stats.calories?.value).toBe(240);
  });

  it("reads laps, time in zone and the device", () => {
    expect(a!.laps.map((l) => l.start)).toEqual([0, 600]);
    expect(a!.laps[0]!.timerTime).toBe(600);
    expect(a!.zones?.heartRate).toEqual({
      seconds: [0, 244, 956, 0, 0],
      highBoundaries: [120, 135, 150, 165, 185],
    });
    expect(file.device).toEqual({
      name: "f1t fixture",
      manufacturer: "development",
      serialNumber: 12345,
      softwareVersion: 1.23,
    });
    expect(file.issues).toEqual([]);
    expect(file.messages).toContainEqual({ name: "record", count: 1200 });
  });
});

describe("files that aren't clean", () => {
  it("opens a truncated file and says where its data ends", async () => {
    const file = await open("truncated.fit");
    const a = file.activities[0]!;
    expect(file.issues[0]?.kind).toBe("truncated");
    const endsAt = (file.issues[0] as { endsAt: number }).endsAt;
    expect(endsAt).toBe(last(a.series.time));
    expect(endsAt).toBeGreaterThan(600);
    expect(endsAt).toBeLessThan(1319);
    // No session survived, so stats are computed and marked.
    expect(a.stats.distance?.computed).toBe(true);
    expect(a.stats.movingTime?.computed).toBe(true);
    expect(a.sport).toBe("cycling"); // from the lap, as no session survived
    expect(a.pauses).toEqual([{ start: 700, end: 820 }]);
  });

  it("opens a file with a bad checksum and flags it", async () => {
    const file = await open("bad-checksum.fit");
    expect(file.issues).toEqual([{ kind: "checksum" }]);
    expect(file.activities[0]!.series.length).toBe(300);
  });

  it("reconstructs compressed timestamps and synthesises a session", async () => {
    const file = await open("compressed-timestamps.fit");
    const a = file.activities[0]!;
    expect(a.series.length).toBe(41);
    expect(Array.from(a.series.time.slice(0, 3))).toEqual([0, 1, 2]);
    expect(last(a.series.time)).toBe(40);
    expect(a.sport).toBe("generic");
    expect(a.series.distanceComputed).toBe(true);
    expect(a.stats.distance?.computed).toBe(true);
    expect(a.stats.avgHeartRate?.computed).toBe(true);
    expect(a.stats.calories).toBeUndefined();
  });

  it("reads big-endian files with enhanced fields declared as arrays", async () => {
    const a = (await open("big-endian.fit")).activities[0]!;
    expect(a.series.metrics.speed?.[0]).toBe(7);
    expect(a.series.metrics.altitude?.[0]).toBe(5);
    expect(a.series.metrics.cadence).toBeUndefined();
  });
});

describe("other activities", () => {
  it("hides implausible zeros and computes what the device left out (run)", async () => {
    const a = (await open("run.fit")).activities[0]!;
    expect(a.sport).toBe("running");
    expect(a.series.metrics.power).toBeUndefined();
    expect(a.series.metrics.temperature).toBeUndefined();
    expect(a.stats.normalizedPower).toBeUndefined();
    expect(a.stats.avgTemperature).toBeUndefined();
    expect(a.stats.movingTime).toEqual({ value: 599, computed: true });
  });

  it("charts an indoor ride without GPS", async () => {
    const a = (await open("indoor.fit")).activities[0]!;
    expect(a.subSport).toBe("indoor_cycling");
    expect(a.series.metrics.lat).toBeUndefined();
    expect(a.series.metrics.grade).toBeUndefined();
    expect(a.series.metrics.power).toBeDefined();
    expect(a.series.distanceComputed).toBe(false);
  });

  it("turns developer fields into extra series and lists unknown messages", async () => {
    const file = await open("developer-fields.fit");
    const extra = file.activities[0]!.series.extra;
    expect(extra.map((e) => [e.key, e.units])).toEqual([["Core Temp", "C"]]);
    expect(Array.from(extra[0]!.values.slice(0, 3))).toEqual([37, 38, 39]);
    expect(file.messages).toContainEqual({ name: "unknown_65280", count: 2 });
  });

  it("splits a multisport file into one activity per session", async () => {
    const file = await open("multisport.fit");
    expect(file.activities.map((a) => a.sport)).toEqual([
      "cycling",
      "transition",
      "running",
      "cycling",
    ]);
    expect(file.activities.map((a) => a.series.length)).toEqual([300, 60, 300, 240]);
    expect(file.activities.every((a) => a.sessionCount === 4 && a.laps.length === 1)).toBe(true);
    // Each session's distance starts near 0, though the file's distance is cumulative.
    for (const a of file.activities) expect(a.series.metrics.distance![0]).toBeLessThan(10);
  });

  it("decodes 24 hours at 1 Hz quickly", { timeout: 30_000 }, async () => {
    const t = performance.now();
    const r = await decodeFit(toBuffer(longRide()));
    const elapsed = performance.now() - t;
    expect(r.ok && r.file.activities[0]!.series.length).toBe(86_400);
    expect(elapsed).toBeLessThan(15_000);
  });
});

describe.skipIf(!hasFixture("private/ride.fit"))(
  "the owner's ride (local only, never committed)",
  () => {
    it("decodes with the quirks the research found", async () => {
      const file = await open("private/ride.fit");
      const a = file.activities[0]!;
      expect(a.sport).toBe("cycling");
      for (const m of ["lat", "speed", "altitude", "heartRate", "temperature", "grade"] as const)
        expect(a.series.metrics[m]).toBeDefined();
      expect(a.series.metrics.power).toBeUndefined();
      expect(a.series.metrics.cadence).toBeUndefined();
      expect(a.stats.normalizedPower).toBeUndefined();
      expect(a.stats.movingTime?.computed).toBe(false);
      expect(a.pauses.length).toBeGreaterThan(0);
      expect(file.issues).toEqual([]);
    });
  },
);

describe("helpers", () => {
  it("reads numbers from scalars, FIT arrays and masks", () => {
    expect([num(3), num([4, 4]), num({ value: 5 }), num(NaN), num("6"), num(null)]).toEqual([
      3,
      4,
      5,
      undefined,
      undefined,
      undefined,
    ]);
  });

  it("checks the FIT header", () => {
    const ok = new Uint8Array(loadFixture("ride.fit"));
    expect(readHeader(ok)).toEqual({ headerSize: 14, dataSize: ok.length - 16 });
    const bad = ok.slice(0, 14);
    bad[0] = 13;
    expect(readHeader(bad)).toBeNull();
  });

  it("computes normalized power", () => {
    const time = Float64Array.from({ length: 120 }, (_, i) => i);
    expect(normalizedPower(time, new Float64Array(120).fill(200))).toBeCloseTo(200);
    expect(normalizedPower(time.slice(0, 10), new Float64Array(10).fill(200))).toBeUndefined();
  });
});
