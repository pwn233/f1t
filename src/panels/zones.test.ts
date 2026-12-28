import { describe, expect, it } from "vitest";
import { zoneStops } from "./zones";

describe("zoneStops", () => {
  it("gives hard-edged stops: each zone's colour from its lower to its upper boundary", () => {
    // y-range 100..200 with zone tops at 120, 150: Z1 0..0.2, Z2 0.2..0.5, Z3 above.
    expect(zoneStops([120, 150], 100, 200)).toEqual([
      { offset: 0, zone: 0 },
      { offset: 0.2, zone: 0 },
      { offset: 0.2, zone: 1 },
      { offset: 0.5, zone: 1 },
      { offset: 0.5, zone: 2 },
      { offset: 1, zone: 2 },
    ]);
  });

  it("clamps boundaries outside the visible range and caps at the last zone colour", () => {
    expect(zoneStops([50, 120, 150, 165, 185, 200], 130, 140)).toEqual([
      { offset: 0, zone: 0 },
      { offset: 0, zone: 0 },
      { offset: 0, zone: 1 },
      { offset: 0, zone: 1 },
      { offset: 0, zone: 2 },
      { offset: 1, zone: 2 },
      { offset: 1, zone: 3 },
      { offset: 1, zone: 3 },
      { offset: 1, zone: 4 },
      { offset: 1, zone: 4 },
      { offset: 1, zone: 4 },
      { offset: 1, zone: 4 },
      { offset: 1, zone: 4 },
      { offset: 1, zone: 4 },
    ]);
  });
});
