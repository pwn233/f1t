// PROTOTYPE (wayfinder ticket #27): desktop overlay variants, picked with ?variant=A|B|C.
// Phone and tablet always get the bottom drawer. Throwaway: lives on prototype/dialog-drawer.
export const VARIANTS = {
  A: "Centred dialog (fade + scale)",
  B: "Full side sheet (slides in from the right)",
  C: "Rising panel (two columns, slides up)",
} as const;
export type Variant = keyof typeof VARIANTS;

export function protoVariant(): Variant {
  const v = new URLSearchParams(location.search).get("variant");
  return v && v in VARIANTS ? (v as Variant) : "A";
}
