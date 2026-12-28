import { create } from "zustand";
import { persist } from "zustand/middleware";

export type Theme = "auto" | "light" | "dark";
export type Units = "metric" | "imperial";
export type TempUnit = "c" | "f";
export type Lang = "en" | "th";
export type Smoothing = 0 | 5 | 30;
/** Chart x-axis: Distance, or Moving time (SPEC §3 Alignment). */
export type XAxis = "distance" | "time";

export interface SettingsState {
  theme: Theme;
  units: Units;
  tempUnit: TempUnit;
  lang: Lang;
  smoothing: Smoothing;
  xAxis: XAxis;
  setTheme: (theme: Theme) => void;
  setUnits: (units: Units) => void;
  setTempUnit: (tempUnit: TempUnit) => void;
  setLang: (lang: Lang) => void;
  setSmoothing: (smoothing: Smoothing) => void;
  setXAxis: (xAxis: XAxis) => void;
}

/** localStorage key; the origin is shared across pwn233.github.io repos, so keys are prefixed (SPEC §10). */
export const SETTINGS_KEY = "f1t:settings";

export const DEFAULT_SETTINGS = {
  theme: "auto",
  units: "metric",
  tempUnit: "c",
  lang: "en",
  smoothing: 5,
  xAxis: "distance",
} as const satisfies Pick<
  SettingsState,
  "theme" | "units" | "tempUnit" | "lang" | "smoothing" | "xAxis"
>;

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      ...DEFAULT_SETTINGS,
      setTheme: (theme) => set({ theme }),
      setUnits: (units) => set({ units }),
      setTempUnit: (tempUnit) => set({ tempUnit }),
      setLang: (lang) => set({ lang }),
      setSmoothing: (smoothing) => set({ smoothing }),
      setXAxis: (xAxis) => set({ xAxis }),
    }),
    {
      name: SETTINGS_KEY,
      version: 1,
      partialize: ({ theme, units, tempUnit, lang, smoothing, xAxis }) => ({
        theme,
        units,
        tempUnit,
        lang,
        smoothing,
        xAxis,
      }),
    },
  ),
);
