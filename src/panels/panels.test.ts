import { describe, expect, it } from "vitest";
import { decodeFit } from "@/fit/decode";
import type { Activity } from "@/fit/model";
import { loadFixture } from "@/test/fixtures";
import {
  breakpointFor,
  clampSize,
  columnsFor,
  defaultLayout,
  extraField,
  extraKey,
  isExtra,
  limits,
  movePanel,
  swapPanels,
  orderKeys,
  pack,
  preset,
  readingOrder,
  resizePanel,
  resolveLayout,
  rowHeightFor,
  type PanelKey,
} from "./layout";
import {
  buildLine,
  cropLine,
  downsample,
  joinLines,
  lapXs,
  lastX,
  overhang,
  smooth,
  valueAt,
  xValues,
} from "./prepare";
import { displayUnit, distanceUnit, elevationUnit, speedMode } from "./units";
import { baselineOf, visibleFiles } from "./visible";
import type { OpenFile } from "@/store/files";

const activity = async (name: string): Promise<Activity> => {
  const r = await decodeFit(loadFixture(name));
  if (!r.ok) throw new Error(name);
  return r.file.activities[0]!;
};
const f64 = (xs: number[]) => Float64Array.from(xs);
const metric = { units: "metric", tempUnit: "c", sport: "cycling" } as const;

describe("units (SPEC §4, §8)", () => {
  it("picks speed or pace by sport", () => {
    expect(
      ["cycling", "running", "walking", "hiking", "swimming", "rowing"].map(speedMode),
    ).toEqual(["speed", "pace", "pace", "pace", "swim", "speed"]);
  });

  it("converts and formats speed, pace and swim pace", () => {
    const kmh = displayUnit("speed", metric);
    expect([kmh.unit, kmh.format(kmh.convert(10))]).toEqual(["km/h", "36.0"]);
    const mph = displayUnit("speed", { ...metric, units: "imperial" });
    expect([mph.unit, mph.format(mph.convert(10))]).toEqual(["mph", "22.4"]);
    const pace = displayUnit("speed", { ...metric, sport: "running" });
    expect([pace.unit, pace.format(pace.convert(1000 / 300)), pace.invert]).toEqual([
      "/km",
      "5:00",
      true,
    ]);
    expect(pace.convert(0.1)).toBeNaN(); // stopped: no pace
    const mi = displayUnit("speed", { ...metric, units: "imperial", sport: "running" });
    expect(mi.unit).toBe("/mi");
    const swim = displayUnit("speed", { ...metric, sport: "swimming" });
    expect([swim.unit, swim.format(swim.convert(1))]).toEqual(["/100m", "1:40"]);
    expect(displayUnit("speed", { ...metric, units: "imperial", sport: "swimming" }).unit).toBe(
      "/100yd",
    );
  });

  it("converts the other metrics", () => {
    const fmt = (
      m: Parameters<typeof displayUnit>[0],
      v: number,
      ctx = metric as Parameters<typeof displayUnit>[1],
    ) => {
      const u = displayUnit(m, ctx);
      return `${u.format(u.convert(v))} ${u.unit}`;
    };
    expect(fmt("heartRate", 141.4)).toBe("141 bpm");
    expect(fmt("power", 250.6)).toBe("251 W");
    expect(fmt("cadence", 88)).toBe("88 rpm");
    expect(fmt("cadence", 85, { ...metric, sport: "running" })).toBe("170 spm");
    expect(fmt("temperature", 30)).toBe("30 °C");
    expect(fmt("temperature", 30, { ...metric, tempUnit: "f" })).toBe("86 °F");
    expect(fmt("altitude", 100)).toBe("100 m");
    expect(fmt("altitude", 100, { ...metric, units: "imperial" })).toBe("328 ft");
    expect(fmt("grade", 1.234)).toBe("1.2 %");
    expect(elevationUnit("imperial").unit).toBe("ft");
    const mi = distanceUnit("imperial");
    expect(`${mi.format(mi.convert(1609.344))} ${mi.unit}`).toBe("1.00 mi");
  });
});

describe("chart data", () => {
  it("smooths over a centred time window, skipping gaps", () => {
    const t = f64([0, 1, 2, 3, 4]);
    expect(Array.from(smooth(t, f64([0, 10, 20, 30, 40]), 2))).toEqual([5, 10, 20, 30, 35]);
    const v = f64([1, NaN, 3]);
    expect(smooth(t.slice(0, 3), v, 0)).toBe(v);
    expect(Array.from(smooth(t.slice(0, 3), v, 2))).toEqual([1, NaN, 3]);
  });

  it("keeps peaks when downsampling and breaks lines at gaps", () => {
    const n = 1000;
    const x = f64(Array.from({ length: n }, (_, i) => i));
    const y = f64(
      Array.from({ length: n }, (_, i) => (i === 500 ? 99 : i >= 800 && i < 900 ? NaN : 0)),
    );
    const d = downsample({ x, y }, 50);
    expect(d.x.length).toBeLessThanOrEqual(100);
    expect(Math.max(...Array.from(d.y).filter((v) => !Number.isNaN(v)))).toBe(99);
    expect(Array.from(d.y).some(Number.isNaN)).toBe(true);
    const small = { x: f64([0, 1]), y: f64([1, 2]) };
    expect(downsample(small, 50)).toBe(small);
  });

  it("joins lines on a shared x with nulls", () => {
    expect(
      joinLines([
        { x: f64([0, 2]), y: f64([1, NaN]) },
        undefined,
        { x: f64([1, 2]), y: f64([5, 6]) },
      ]),
    ).toEqual([
      [0, 1, 2],
      [1, null, null],
      [null, null, null],
      [null, 5, 6],
    ]);
  });

  it("reads the value nearest the cursor, nothing outside the line", () => {
    const line = { x: f64([0, 10, 20]), y: f64([1, 2, NaN]) };
    expect([
      valueAt(line, 4),
      valueAt(line, 6),
      valueAt(line, 19),
      valueAt(line, 25),
      valueAt(line, -1),
    ]).toEqual([1, 2, undefined, undefined, undefined]);
    expect(valueAt({ x: f64([]), y: f64([]) }, 0)).toBeUndefined();
  });

  it("builds lines by distance or Moving time, and places lap lines", async () => {
    const a = await activity("ride.fit");
    const km = distanceUnit("metric");
    const speed = displayUnit("speed", metric);
    const byDistance = buildLine(a, "speed", "distance", 0, speed, km)!;
    expect(byDistance.x[0]).toBeCloseTo(0.007);
    expect(byDistance.y[0]).toBeCloseTo(25.2);
    const byTime = buildLine(a, "speed", "time", 5, speed, km)!;
    expect(byTime.x[byTime.x.length - 1]).toBe(1198);
    expect(buildLine(await activity("run.fit"), "power", "distance", 5, speed, km)).toBeUndefined();
    expect(lapXs(a, "time", km)).toEqual([600]);
    expect(lapXs(await activity("run.fit"), "time", km)).toEqual([]);
    const indoorLess = await activity("compressed-timestamps.fit");
    expect(xValues(indoorLess, "distance", km)[1]).toBeCloseTo(0.003); // computed distance
  });
});

describe("default layout (SPEC §6)", () => {
  it("picks columns and row height by container width", () => {
    expect([1500, 1400, 1399, 1000, 999, 600, 390].map(columnsFor)).toEqual([6, 6, 4, 4, 2, 2, 2]);
    expect([rowHeightFor(390), rowHeightFor(600)]).toEqual([64, 72]);
  });

  it("orders and sizes panels per breakpoint", () => {
    const all = ["details", "grade", "power", "map", "summary", "speed", "zones"] as const;
    expect(defaultLayout(1400, all)).toEqual([
      { id: "summary", w: 2, h: 3 },
      { id: "map", w: 2, h: 5 },
      { id: "speed", w: 2, h: 2 },
      { id: "zones", w: 2, h: 2 },
      { id: "power", w: 1, h: 2 },
      { id: "grade", w: 1, h: 2 },
      { id: "details", w: 4, h: 3 },
    ]);
    const tablet = defaultLayout(800, ["map", "details"]);
    expect(tablet).toEqual([
      { id: "map", w: 2, h: 4 },
      { id: "details", w: 2, h: 3 },
    ]);
    expect(defaultLayout(390, ["map"])[0]!.h).toBe(3);
  });
});

describe("visible files and the Baseline (SPEC §3)", () => {
  it("is the Primary file when visible, else the next Visible file", async () => {
    const a = await activity("ride.fit");
    const f = (id: string, over: Partial<OpenFile> = {}): OpenFile => ({
      id,
      name: id,
      sessionIndex: 0,
      slot: 0,
      hidden: false,
      status: "ready",
      activity: a,
      issues: [],
      ...over,
    });
    const files = [f("a", { hidden: true }), f("b", { status: "reading" }), f("c"), f("d")];
    const visible = visibleFiles(files);
    expect(visible.map((v) => v.id)).toEqual(["c", "d"]);
    expect(baselineOf(visible, "d")?.id).toBe("d");
    expect(baselineOf(visible, "a")?.id).toBe("c");
    expect(baselineOf([], "a")).toBeUndefined();
  });
});

describe("compare: Baseline length and cropping (SPEC §3)", () => {
  it("measures lengths, crops lines and ignores tiny overhangs", async () => {
    const ride = await activity("ride.fit");
    const short = await activity("big-endian.fit");
    const km = distanceUnit("metric");
    expect(lastX(ride, "distance", km)).toBeCloseTo(8.45, 2);
    expect(lastX(short, "time", km)).toBe(299);
    const line = { x: f64([0, 1, 2, 3]), y: f64([1, 2, 3, 4]) };
    expect(Array.from(cropLine(line, 1.5).x)).toEqual([0, 1]);
    expect(cropLine(line, 5)).toBe(line);
    expect(overhang([10, 10.04, 12, 8], 10)).toEqual([0, 0, 2, 0]);
  });
});

describe("layout editing helpers (SPEC §6)", () => {
  it("packs like a dense grid, so reading order follows the default order", () => {
    const items = pack(defaultLayout(1280, ["summary", "map", "speed", "heartRate", "zones"]), 4);
    expect(items.map((it) => [it.i, it.x, it.y])).toEqual([
      ["summary", 0, 0],
      ["map", 2, 0],
      ["speed", 0, 3],
      ["heartRate", 0, 5],
      ["zones", 2, 5],
    ]);
    expect(readingOrder(items).map((it) => it.i)).toEqual([
      "summary",
      "map",
      "speed",
      "heartRate",
      "zones",
    ]);
  });

  it("puts extra field charts just above Details", () => {
    expect(orderKeys(["details", "extra:Core Temp", "summary"])).toEqual([
      "summary",
      "extra:Core Temp",
      "details",
    ]);
    expect(defaultLayout(1280, ["extra:Core Temp"])).toEqual([
      { id: "extra:Core Temp", w: 2, h: 2 },
    ]);
    expect([
      isExtra("extra:x"),
      isExtra("speed"),
      extraField("extra:Core Temp"),
      extraKey("x"),
    ]).toEqual([true, false, "Core Temp", "extra:x"]);
  });

  it("clamps sizes and S/M/L presets to each panel's limits", () => {
    expect(limits("map", 4)).toEqual({ minW: 2, minH: 3, maxW: 4, maxH: 12 });
    expect(limits("details", 2).minH).toBe(2);
    expect(limits("speed", 6).maxH).toBe(8);
    expect(clampSize("speed", 4, 9, 20)).toEqual({ w: 4, h: 8 });
    expect(preset("S", "speed", 4)).toEqual({ w: 1, h: 2 });
    expect(preset("S", "map", 4)).toEqual({ w: 2, h: 3 });
    expect(preset("M", "speed", 4)).toEqual({ w: 2, h: 3 });
    expect(preset("L", "speed", 6)).toEqual({ w: 4, h: 4 });
    expect(preset("L", "speed", 2)).toEqual({ w: 2, h: 4 });
    expect(breakpointFor(390)).toBe("sm");
  });

  it("resolves a saved layout: keeps present panels, clamps, appends new ones below", () => {
    const saved = [
      { i: "speed", id: "speed", x: 3, y: 0, w: 3, h: 20 },
      { i: "gone", id: "gone", x: 0, y: 0, w: 1, h: 1 },
    ] as unknown as Parameters<typeof resolveLayout>[0];
    const items = resolveLayout(saved, ["speed", "summary"], "lg");
    expect(items).toEqual([
      { i: "speed", id: "speed", x: 1, y: 0, w: 3, h: 8 },
      { i: "summary", id: "summary", x: 0, y: 8, w: 2, h: 3 },
    ]);
    expect(resolveLayout(undefined, ["summary"], "sm")).toEqual([
      { i: "summary", id: "summary", x: 0, y: 0, w: 2, h: 3 },
    ]);
  });

  it("swaps two panels: same sizes exchange places, nothing else moves", () => {
    const items = pack(defaultLayout(1280, ["summary", "map", "speed", "heartRate"]), 4);
    const swapped = swapPanels(items, "speed", "heartRate", 4);
    const at = (id: string) => swapped.find((it) => it.i === id)!;
    const was = (id: string) => items.find((it) => it.i === id)!;
    expect([at("speed").x, at("speed").y]).toEqual([was("heartRate").x, was("heartRate").y]);
    expect([at("heartRate").x, at("heartRate").y]).toEqual([was("speed").x, was("speed").y]);
    expect(at("summary")).toEqual(was("summary"));
    expect(at("map")).toEqual(was("map"));
  });

  it("swaps panels of different sizes, each keeping its size, and closes gaps", () => {
    const items = pack(defaultLayout(1280, ["summary", "map", "power", "cadence"]), 4);
    const swapped = swapPanels(items, "summary", "power", 4);
    expect(readingOrder(swapped).map((it) => it.i)).toEqual(["power", "map", "summary", "cadence"]);
    expect(swapped.find((it) => it.i === "summary")).toMatchObject({ w: 2, h: 3 });
    expect(swapped.find((it) => it.i === "power")).toMatchObject({ w: 1, h: 2 });
    expect(swapPanels(items, "summary", "summary", 4)).toEqual(items);
    expect(swapPanels(items, "summary", "nope" as PanelKey, 4)).toEqual(items);
  });

  it("moves a panel earlier or later in reading order, and resizes in place", () => {
    const items = pack(defaultLayout(1280, ["summary", "map", "speed"]), 4);
    expect(readingOrder(movePanel(items, "speed", -1, 4)).map((it) => it.i)).toEqual([
      "summary",
      "speed",
      "map",
    ]);
    expect(movePanel(items, "summary", -1, 4)).toEqual(items); // already first
    expect(movePanel(items, "nope" as PanelKey, 1, 4)).toEqual(items);
    const resized = resizePanel(items, "map", { w: 4, h: 4 }, 4);
    expect(resized.find((it) => it.i === "map")).toMatchObject({ x: 0, w: 4, h: 4 });
  });
});
