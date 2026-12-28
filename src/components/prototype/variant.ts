// PROTOTYPE (wayfinder ticket #29): chart colour variants, picked with ?variant=A|B|C.
// Throwaway: lives on prototype/chart-colors.
export const VARIANTS = {
  A: "Ink line + zone bands behind HR, power, temperature",
  B: "Line coloured by zone (green → red); accent elsewhere",
  C: "Calm accent line with soft fill; zone colours only in Zones",
} as const;
export type Variant = keyof typeof VARIANTS;

export function protoVariant(): Variant {
  const v = new URLSearchParams(location.search).get("variant");
  return v && v in VARIANTS ? (v as Variant) : "A";
}
