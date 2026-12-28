// Tooltips (SPEC §8): shadcn-style on Base UI Tooltip. A desktop extra only: they open on hover
// (after 500 ms) or keyboard focus, never on phone or tablet (SPEC §2), so nothing important
// lives only here. The tooltip code loads lazily (preloaded at idle by App); until then a Tip
// renders its trigger alone.
import { useSyncExternalStore, type ReactElement, type ReactNode } from "react";
import { useIsTouchLayout } from "@/hooks/useMediaQuery";

let impl: typeof import("./tooltip-impl") | undefined;
const listeners = new Set<() => void>();
export const loadTooltips = () =>
  import("./tooltip-impl").then((m) => {
    impl = m;
    listeners.forEach((l) => l());
  });
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

interface TipProps {
  /** The tooltip text. */
  label: ReactNode;
  /** The trigger: one element (a button, a handle) that receives the tooltip's props and ref. */
  children: ReactElement;
  side?: "top" | "bottom" | "left" | "right";
}

/** Wrap one element to give it a tooltip (desktop only). */
export function Tip({ label, children, side = "top" }: TipProps) {
  const touch = useIsTouchLayout();
  const loaded = useSyncExternalStore(subscribe, () => impl);
  if (touch) return children;
  if (!loaded) {
    void loadTooltips();
    return children;
  }
  return (
    <loaded.TipImpl label={label} side={side}>
      {children}
    </loaded.TipImpl>
  );
}
