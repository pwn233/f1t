// PROTOTYPE (wayfinder ticket #28): loading-state variants, picked with ?variant=A|B|C.
// ?slow=<ms> stretches decoding and map loading so the states can be judged.
// Throwaway: lives on prototype/skeletons.
import { configureFiles } from "@/store/files";
import { createDecoder } from "@/fit/client";

export const VARIANTS = {
  A: "Shimmer skeletons (panel shapes)",
  B: "Panel frames + progressive map (track first)",
  C: "Top progress bar only",
} as const;
export type Variant = keyof typeof VARIANTS;

export function protoVariant(): Variant {
  const v = new URLSearchParams(location.search).get("variant");
  return v && v in VARIANTS ? (v as Variant) : "A";
}

export const SLOW = Number(new URLSearchParams(location.search).get("slow") ?? 0);
export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

if (SLOW) {
  const dec = createDecoder();
  configureFiles({ decode: async (buf) => (await sleep(SLOW), dec.decode(buf)) });
}
