// Writes the committed FIT fixtures. `bun run fixtures` regenerates them; a unit test checks they match.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { FIXTURES } from "../src/fit/testing/fixtures.ts";

const dir = join(process.cwd(), "fixtures");
mkdirSync(dir, { recursive: true });
for (const [name, make] of Object.entries(FIXTURES)) {
  const bytes = make();
  writeFileSync(join(dir, name), bytes);
  console.log(`${name.padEnd(28)} ${bytes.length} B`);
}
