// Panel Layouts (SPEC §6): one saved Layout per breakpoint, hidden panels, added extra field
// charts, and Edit mode. Persisted to localStorage under an f1t: key (SPEC §10).
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { isExtra, type Breakpoint, type Item, type PanelKey } from "@/panels/layout";

export const LAYOUT_KEY = "f1t:layout";

export interface LayoutSnapshot {
  layouts: Partial<Record<Breakpoint, Item[]>>;
  /** Panels hidden in edit mode (shown again from the Hidden list). */
  hidden: PanelKey[];
  /** Extra field charts the user added from the Hidden list. */
  extras: PanelKey[];
}

interface LayoutState extends LayoutSnapshot {
  editing: boolean;
  setEditing(editing: boolean): void;
  save(bp: Breakpoint, items: readonly Item[]): void;
  hide(key: PanelKey): void;
  show(key: PanelKey): void;
  /** Back to the defaults for every width; returns what was there, for Undo. */
  reset(): LayoutSnapshot;
  restore(snapshot: LayoutSnapshot): void;
}

const EMPTY: LayoutSnapshot = { layouts: {}, hidden: [], extras: [] };

export const useLayout = create<LayoutState>()(
  persist(
    (set, get) => ({
      ...EMPTY,
      editing: false,
      setEditing: (editing) => set({ editing }),
      save: (bp, items) =>
        set((s) => ({
          layouts: {
            ...s.layouts,
            [bp]: items.map(({ i, x, y, w, h }) => ({ i, id: i, x, y, w, h })),
          },
        })),
      hide: (key) =>
        set((s) =>
          isExtra(key)
            ? { extras: s.extras.filter((k) => k !== key) }
            : { hidden: s.hidden.includes(key) ? s.hidden : [...s.hidden, key] },
        ),
      show: (key) =>
        set((s) =>
          isExtra(key)
            ? { extras: s.extras.includes(key) ? s.extras : [...s.extras, key] }
            : { hidden: s.hidden.filter((k) => k !== key) },
        ),
      reset: () => {
        const { layouts, hidden, extras } = get();
        set(EMPTY);
        return { layouts, hidden, extras };
      },
      restore: (snapshot) => set(snapshot),
    }),
    {
      name: LAYOUT_KEY,
      version: 1,
      partialize: ({ layouts, hidden, extras }) => ({ layouts, hidden, extras }),
    },
  ),
);
