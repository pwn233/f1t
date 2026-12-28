// The shared cursor between charts and the Route map (SPEC §5 two-way sync). Charts also sync
// among themselves through uPlot; this bus carries the x value to and from the map.
import { create } from "zustand";

export type CursorSource = "chart" | "map";

interface CursorState {
  /** x on the current axis (distance in display units, or Moving time in s); undefined = none. */
  x?: number;
  source?: CursorSource;
  set(x: number | undefined, source: CursorSource): void;
}

export const useCursor = create<CursorState>()((set) => ({
  set: (x, source) => set({ x, source }),
}));
