import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PROFILE_MESSAGES } from "../../../node_modules/fit-file-parser/dist/profile.js";
import { fixturePath } from "@/test/fixtures";
import { crc16 } from "../crc";
import { transferables } from "../model";
import { decodeFit } from "../decode";
import { PROFILE_MESSAGE_NUMBERS } from "../profile-numbers";
import { FIXTURES, ride } from "./fixtures";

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
