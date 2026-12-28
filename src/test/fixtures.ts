import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const DIR = join(process.cwd(), "fixtures");

export const fixturePath = (name: string) => join(DIR, name);
export const hasFixture = (name: string) => existsSync(fixturePath(name));

/** A fixture's bytes as a standalone ArrayBuffer (decoders may transfer or patch it). */
export function loadFixture(name: string): ArrayBuffer {
  const b = readFileSync(fixturePath(name));
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer;
}

export const toBuffer = (bytes: Uint8Array): ArrayBuffer =>
  bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length) as ArrayBuffer;

/** A fixture as a picked File (optionally under another name). */
export const fixtureFile = (name: string, as = name.split("/").pop()!) =>
  new File([readFileSync(fixturePath(name))], as);

/** Let fire-and-forget IndexedDB writes settle. */
export const settle = () => new Promise((r) => setTimeout(r, 30));
