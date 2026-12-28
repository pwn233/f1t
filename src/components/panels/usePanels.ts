import { useMemo } from "react";
import type { Messages } from "@/i18n/messages";
import { useT } from "@/i18n/useT";
import { extraField, extraKey, isExtra, type PanelKey } from "@/panels/layout";
import { CHART_METRICS, type ChartMetric } from "@/panels/units";
import { baselineOf, visibleFiles, type VisibleFile } from "@/panels/visible";
import { useFiles } from "@/store/files";
import { useLayout } from "@/store/layout";
import { chartTitle } from "./ChartPanel";

export function panelTitle(key: PanelKey, sport: string, t: Messages): string {
  if (isExtra(key)) return extraField(key);
  switch (key) {
    case "summary":
      return t.summary;
    case "map":
      return t.routeMap;
    case "zones":
      return t.zones;
    case "details":
      return t.details;
    default:
      return chartTitle(key as ChartMetric, sport, t);
  }
}

/**
 * The panels in the Layout and those in the Hidden list (SPEC §4, §6): Core panels always exist
 * (hidden ones wait in the list); Zones only with time-in-zone data; extra field charts start in
 * the list and join the Layout when added.
 */
export function usePanels() {
  const t = useT();
  const files = useFiles((s) => s.files);
  const primaryId = useFiles((s) => s.primaryId);
  const hidden = useLayout((s) => s.hidden);
  const extras = useLayout((s) => s.extras);

  return useMemo(() => {
    const visible = visibleFiles(files);
    const baseline = baselineOf(visible, primaryId);
    // Baseline first, then the other Visible files in list order (compare colours stay per file).
    const ordered = baseline ? [baseline, ...visible.filter((f) => f !== baseline)] : [];
    const units = new Map<string, string | undefined>();
    for (const f of visible)
      for (const e of f.activity.series.extra) if (!units.has(e.key)) units.set(e.key, e.units);
    const available: PanelKey[] = ["summary", "map", ...CHART_METRICS, "details"];
    if (visible.some((f) => f.activity.zones)) available.push("zones");
    const extraKeys = [...units.keys()].map(extraKey);
    const shown = [
      ...available.filter((k) => !hidden.includes(k)),
      ...extraKeys.filter((k) => extras.includes(k)),
    ];
    const hiddenList = [
      ...available.filter((k) => hidden.includes(k)),
      ...extraKeys.filter((k) => !extras.includes(k)),
    ];
    const sport = baseline?.activity.sport ?? "generic";
    return {
      visible,
      baseline,
      ordered,
      shown,
      hiddenList,
      sport,
      extraUnits: units,
      title: (k: PanelKey) => panelTitle(k, sport, t),
    };
  }, [files, primaryId, hidden, extras, t]);
}

export type Panels = ReturnType<typeof usePanels>;
export type { VisibleFile };

export { resetLayout } from "@/store/resetLayout";
