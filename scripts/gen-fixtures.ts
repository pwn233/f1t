// Writes the committed FIT fixtures and the bundled sample ride. `bun run fixtures` regenerates
// them; a unit test checks the committed bytes still match the generator.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { FIXTURES, PUBLIC_FILES } from "../src/fit/testing/fixtures.ts";

const write = (dir: string, files: Record<string, () => Uint8Array>) => {
  mkdirSync(dir, { recursive: true });
  for (const [name, make] of Object.entries(files)) {
    const bytes = make();
    writeFileSync(join(dir, name), bytes);
    console.log(`${join(dir, name).padEnd(36)} ${bytes.length} B`);
  }
};
write(join(process.cwd(), "fixtures"), FIXTURES);
write(join(process.cwd(), "public"), PUBLIC_FILES);
