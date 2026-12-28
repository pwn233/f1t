import { describe, expect, it } from "vitest";
import { formatDuration, formatKm } from "./format";

describe("formatDuration", () => {
  it("uses m:ss under an hour", () => expect(formatDuration(272)).toBe("4:32"));
  it("uses h:mm:ss from an hour", () => expect(formatDuration(6509)).toBe("1:48:29"));
  it("clamps negatives to zero", () => expect(formatDuration(-5)).toBe("0:00"));
});

describe("formatKm", () => {
  it("formats metres as km with 2 decimals", () => expect(formatKm(47141.06)).toBe("47.14"));
});
