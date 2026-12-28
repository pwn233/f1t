import { beforeEach, describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS, SETTINGS_KEY, useSettings } from "./settings";

beforeEach(() => useSettings.setState(DEFAULT_SETTINGS));

describe("settings store", () => {
  it("starts with the spec defaults", () => {
    const s = useSettings.getState();
    expect([s.theme, s.units, s.tempUnit, s.lang, s.smoothing]).toEqual([
      "auto",
      "metric",
      "c",
      "en",
      5,
    ]);
  });

  it("updates each setting", () => {
    const s = useSettings.getState();
    s.setTheme("dark");
    s.setUnits("imperial");
    s.setTempUnit("f");
    s.setLang("th");
    s.setSmoothing(30);
    const n = useSettings.getState();
    expect([n.theme, n.units, n.tempUnit, n.lang, n.smoothing]).toEqual([
      "dark",
      "imperial",
      "f",
      "th",
      30,
    ]);
  });

  it("persists only the values under the f1t: prefixed key", () => {
    useSettings.getState().setTheme("light");
    const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? "{}");
    expect(saved.state).toEqual({
      theme: "light",
      units: "metric",
      tempUnit: "c",
      lang: "en",
      smoothing: 5,
      xAxis: "distance",
    });
  });
});
