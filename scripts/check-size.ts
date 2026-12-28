// First-load JS budget (SPEC §9): gzip size of the entry chunk plus its static imports must stay ≤ 150 KB.
// Lazy chunks (dynamic imports) are excluded by design. Run after `vite build` (needs build.manifest).
import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";

const BUDGET_KB = 150;
type Chunk = { file: string; isEntry?: boolean; imports?: string[] };
const manifest = JSON.parse(readFileSync("dist/.vite/manifest.json", "utf-8")) as Record<
  string,
  Chunk
>;

const seen = new Set<string>();
const visit = (key: string) => {
  if (seen.has(key)) return;
  seen.add(key);
  manifest[key]?.imports?.forEach(visit);
};
Object.entries(manifest)
  .filter(([, c]) => c.isEntry)
  .forEach(([k]) => visit(k));

let total = 0;
for (const key of seen) {
  const file = manifest[key]!.file;
  if (!file.endsWith(".js")) continue;
  const kb = gzipSync(readFileSync(`dist/${file}`)).length / 1024;
  total += kb;
  console.log(`${kb.toFixed(1).padStart(7)} KB  ${file}`);
}
console.log(`${total.toFixed(1).padStart(7)} KB  first-load JS (gzip), budget ${BUDGET_KB} KB`);
if (total > BUDGET_KB) {
  console.error(`Over budget by ${(total - BUDGET_KB).toFixed(1)} KB`);
  process.exit(1);
}
