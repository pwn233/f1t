// A minimal FIT writer for test fixtures (ported from genfit.py on research/fit-decoding).
// Test tooling only: the app never writes FIT files (SPEC §12).
import { crc16 } from "../crc";

export const BT = {
  enum: 0x00,
  sint8: 0x01,
  uint8: 0x02,
  sint16: 0x83,
  uint16: 0x84,
  sint32: 0x85,
  uint32: 0x86,
  string: 0x07,
  uint32z: 0x8c,
  byte: 0x0d,
} as const;
export type BaseType = (typeof BT)[keyof typeof BT];

const SIZE: Record<BaseType, number> = {
  0x00: 1,
  0x01: 1,
  0x02: 1,
  0x83: 2,
  0x84: 2,
  0x85: 4,
  0x86: 4,
  0x07: 1,
  0x8c: 4,
  0x0d: 1,
};
const INVALID: Record<BaseType, number> = {
  0x00: 0xff,
  0x01: 0x7f,
  0x02: 0xff,
  0x83: 0x7fff,
  0x84: 0xffff,
  0x85: 0x7fffffff,
  0x86: 0xffffffff,
  0x07: 0,
  0x8c: 0,
  0x0d: 0xff,
};

/** A field in a definition. `count` makes it an array; for strings it is the byte width. */
export interface FieldDef {
  num: number;
  type: BaseType;
  count?: number;
}
export interface DevFieldDef {
  num: number;
  size: number;
  devIndex: number;
  type: BaseType;
}
/** `null` writes the type's invalid value ("not recorded"). */
export type Value = number | string | readonly (number | null)[] | null;

interface Definition {
  fields: FieldDef[];
  dev: DevFieldDef[];
}

export class FitWriter {
  private chunks: number[] = [];
  private defs = new Map<number, Definition>();
  private readonly bigEndian: boolean;

  constructor(opts: { bigEndian?: boolean } = {}) {
    this.bigEndian = opts.bigEndian ?? false;
  }

  define(local: number, global: number, fields: FieldDef[], dev: DevFieldDef[] = []): this {
    this.chunks.push(0x40 | local | (dev.length ? 0x20 : 0), 0, this.bigEndian ? 1 : 0);
    this.push(BT.uint16, global);
    this.chunks.push(fields.length);
    for (const f of fields) this.chunks.push(f.num, SIZE[f.type] * (f.count ?? 1), f.type);
    if (dev.length) {
      this.chunks.push(dev.length);
      for (const d of dev) this.chunks.push(d.num, d.size, d.devIndex);
    }
    this.defs.set(local, { fields, dev });
    return this;
  }

  write(local: number, values: readonly Value[], devValues: readonly Value[] = []): this {
    this.chunks.push(local);
    this.body(local, values, devValues);
    return this;
  }

  /** A compressed-timestamp data message: `offset` is the low 5 bits of the timestamp. */
  writeCompressed(local: number, offset: number, values: readonly Value[]): this {
    this.chunks.push(0x80 | ((local & 0x3) << 5) | (offset & 0x1f));
    this.body(local, values, []);
    return this;
  }

  bytes(): Uint8Array {
    return Uint8Array.from(this.chunks);
  }

  private body(local: number, values: readonly Value[], devValues: readonly Value[]): void {
    const def = this.defs.get(local);
    if (!def) throw new Error(`no definition for local message ${local}`);
    def.fields.forEach((f, i) => this.value(f.type, f.count ?? 1, values[i] ?? null));
    def.dev.forEach((d, i) => this.value(d.type, d.size / SIZE[d.type], devValues[i] ?? null));
  }

  private value(type: BaseType, count: number, v: Value): void {
    if (type === BT.string) {
      const bytes = new TextEncoder().encode(typeof v === "string" ? v : "");
      for (let i = 0; i < count; i++)
        this.chunks.push(i < bytes.length && i < count - 1 ? bytes[i]! : 0);
      return;
    }
    const list = Array.isArray(v) ? v : Array.from({ length: count }, () => v as number | null);
    for (let i = 0; i < count; i++) this.push(type, list[i] ?? null);
  }

  private push(type: BaseType, v: number | null): void {
    const size = SIZE[type];
    const n = v === null ? INVALID[type] : v;
    const buf = new DataView(new ArrayBuffer(size));
    const le = !this.bigEndian;
    if (size === 1) buf.setUint8(0, n & 0xff);
    else if (size === 2) buf.setUint16(0, n & 0xffff, le);
    else buf.setUint32(0, n >>> 0, le);
    for (let i = 0; i < size; i++) this.chunks.push(buf.getUint8(i));
  }
}

/** Wrap a message body in a 14-byte header and a file CRC. */
export function wrapFit(body: Uint8Array, opts: { badCrc?: boolean } = {}): Uint8Array {
  const out = new Uint8Array(14 + body.length + 2);
  const view = new DataView(out.buffer);
  out[0] = 14;
  out[1] = 0x20; // protocol 2.0
  view.setUint16(2, 2133, true); // profile 21.33
  view.setUint32(4, body.length, true);
  out.set([0x2e, 0x46, 0x49, 0x54], 8); // ".FIT"
  view.setUint16(12, crc16(out, 0, 12), true);
  out.set(body, 14);
  let crc = crc16(out, 0, 14 + body.length);
  if (opts.badCrc) crc ^= 0xffff;
  view.setUint16(14 + body.length, crc, true);
  return out;
}
