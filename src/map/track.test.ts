import { describe, expect, it } from "vitest";
import { decodeFit } from "@/fit/decode";
import type { Activity } from "@/fit/model";
import { distanceUnit } from "@/panels/units";
import { alignAxis } from "@/panels/prepare";
import { loadFixture } from "@/test/fixtures";
import { bounds, buildTrack, indexAtX, lineGeoJSON, nearestPoint } from "./track";

const activity = async (name: string): Promise<Activity> => {
  const r = await decodeFit(loadFixture(name));
  if (!r.ok) throw new Error(name);
  return r.file.activities[0]!;
};
const km = distanceUnit("metric");

describe("route map tracks (SPEC §5)", () => {
  it("builds a track with x by distance or Moving time, none without GPS", async () => {
    const ride = await activity("ride.fit");
    const t = buildTrack(ride, "distance", km)!;
    expect(t.lon.length).toBe(1200);
    expect(t.x[0]).toBeCloseTo(0.007);
    expect(t.distance[0]).toBe(7);
    expect(buildTrack(ride, "time", km)!.x[1199]).toBe(1198);
    expect(buildTrack(await activity("indoor.fit"), "distance", km)).toBeUndefined();
  });

  it("finds bounds, the point at an x and the point nearest a position", async () => {
    const t = buildTrack(await activity("ride.fit"), "distance", km)!;
    const b = bounds([undefined, t])!;
    expect(b[0][1]).toBeLessThan(b[1][1]);
    expect(bounds([undefined])).toBeUndefined();
    expect(indexAtX(t, 0)).toBe(-1); // before the first point
    expect(indexAtX(t, 99)).toBe(-1); // after the last
    const i = indexAtX(t, 4);
    expect(Math.abs(t.x[i]! - 4)).toBeLessThan(0.01);
    expect(nearestPoint([undefined, t], t.lon[500]!, t.lat[500]!)).toEqual({
      track: 1,
      index: 500,
    });
    expect(nearestPoint([], 0, 0)).toBeUndefined();
    expect(lineGeoJSON(t).geometry.coordinates[0]).toEqual([t.lon[0], t.lat[0]]);
  });

  it("aligns on Moving time when any file lacks distance", async () => {
    const ride = await activity("ride.fit");
    const noDistance = {
      ...ride,
      series: { ...ride.series, metrics: { ...ride.series.metrics, distance: undefined } },
    };
    expect(alignAxis([ride], "distance")).toBe("distance");
    expect(alignAxis([ride, noDistance], "distance")).toBe("time");
  });
});
