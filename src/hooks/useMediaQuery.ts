import { useSyncExternalStore } from "react";

export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const mql = window.matchMedia(query);
      mql.addEventListener("change", onChange);
      return () => mql.removeEventListener("change", onChange);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

/** Phone/tablet or a coarse pointer: popovers become bottom drawers (SPEC §2 drawer rule). */
export function useIsTouchLayout(): boolean {
  const narrow = useMediaQuery("(max-width: 999px)");
  const coarse = useMediaQuery("(pointer: coarse)");
  return narrow || coarse;
}
