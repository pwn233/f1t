import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PROFILE_MESSAGES } from "../../../node_modules/fit-file-parser/dist/profile.js";
import { fixturePath } from "@/test/fixtures";
import { crc16 } from "../crc";
import { transferables } from "../model";
import { decodeFit } from "../decode";
import { PROFILE_MESSAGE_NUMBERS } from "../profile-numbers";
import { FIXTURES, loopRoute, PUBLIC_FILES, ride, sampleRide } from "./fixtures";
import { join } from "node:path";

describe("fixtures", () => {
  it.each(Object.keys(FIXTURES))(
    "committed %s matches the generator (run `bun run fixtures`)",
    (name) => {
      const committed = new Uint8Array(readFileSync(fixturePath(name)));
      expect(Buffer.compare(committed, FIXTURES[name]!())).toBe(0);
    },
  );

  it("writes a valid file CRC", () => {
    const bytes = ride();
    expect(crc16(bytes)).toBe(0); // CRC over data plus its own CRC is zero
    expect(crc16(new TextEncoder().encode("123456789"))).toBe(0xbb3d); // CRC-16/ARC check value
  });
});

describe("profile message numbers", () => {
  it("match the pinned fit-file-parser profile", () => {
    const numbers = Object.keys(PROFILE_MESSAGES as object).map(Number);
    expect([...PROFILE_MESSAGE_NUMBERS].sort((a, b) => a - b)).toEqual(
      numbers.sort((a, b) => a - b),
    );
  });
});

describe("transferables", () => {
  it("lists every column buffer once, and nothing for errors", async () => {
    const r = await decodeFit(ride().buffer as ArrayBuffer);
    const list = transferables(r);
    expect(list.length).toBe(2 + 10); // time, moving and ten metrics
    expect(new Set(list).size).toBe(list.length);
    expect(transferables({ ok: false, error: { kind: "empty" } })).toEqual([]);
  });
});

describe("the bundled sample ride (SPEC §11)", () => {
  it.each(Object.keys(PUBLIC_FILES))("committed public/%s matches the generator", (name) => {
    const committed = new Uint8Array(readFileSync(join(process.cwd(), "public", name)));
    expect(Buffer.compare(committed, PUBLIC_FILES[name]!())).toBe(0);
  });

  it("is one lap of the Sky Lane with every metric, 5 km laps and time in zone", async () => {
    const r = await decodeFit(sampleRide().buffer as ArrayBuffer);
    if (!r.ok) throw new Error("sample did not decode");
    const a = r.file.activities[0]!;
    expect(a.sport).toBe("cycling");
    expect(a.stats.distance!.value / 1000).toBeCloseTo(23.54, 1);
    expect(a.laps).toHaveLength(5); // 4 × 5 km + the rest
    expect(Object.keys(a.series.metrics).sort()).toEqual(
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
    expect(a.zones?.heartRate).toBeDefined();
    expect(r.file.device.name).toBe("f1t sample");
    // Starts and ends on the loop at Suvarnabhumi.
    expect(a.series.metrics.lat![0]).toBeCloseTo(13.6475, 3);
    expect(a.series.metrics.lon![0]).toBeCloseTo(100.7542, 3);
  });

  it("follows the loop by distance, wrapping after one lap", () => {
    const route = loopRoute([
      [0, 0],
      [0.001, 0],
      [0, 0],
    ]);
    expect(route.length).toBeCloseTo(222.4, 0);
    expect(route.at(0).lon).toBe(0);
    expect(route.at(route.length / 2).lon).toBeCloseTo(0.001, 6);
    expect(route.at(route.length + 1).lon).toBeCloseTo(route.at(1).lon, 9);
  });
});
