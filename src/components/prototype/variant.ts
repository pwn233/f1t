// PROTOTYPE (wayfinder ticket #30): scroll-hint variants, picked with ?variant=A|B|C.
// Throwaway: lives on prototype/scroll-hints.
export const VARIANTS = {
  A: "Content fades out at edges with more; no scrollbars (page too)",
  B: "Inner shadow at edges with more; no scrollbars (page too)",
  C: "Content fade + thin scrollbar on hover; page keeps a thin bar",
} as const;
export type Variant = keyof typeof VARIANTS;

export function protoVariant(): Variant {
  const v = new URLSearchParams(location.search).get("variant");
  return v && v in VARIANTS ? (v as Variant) : "A";
}
document.documentElement.dataset.protoScroll = protoVariant();

// The page itself: mark html's edges while scrolling (CSS draws fixed hints at the viewport edges).
import { markEdges } from "@/hooks/useScrollHint";
const page = () => markEdges(document.documentElement);
addEventListener("scroll", page, { passive: true });
addEventListener("resize", page);
new ResizeObserver(page).observe(document.body);
