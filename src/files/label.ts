// Friendly labels for Open files (SPEC §2.1): "26 Dec · Ride · 47.1 km", raw filename secondary.
import type { Activity } from "@/fit/model";
import { sportName } from "@/i18n/messages";
import type { Lang, Units } from "@/store/settings";

const KM_PER_MI = 1.609344;

/** "26 Dec" in the activity's own local time when the file says, else the browser's. */
export function activityDate(a: Activity, lang: Lang): string {
  const fmt = new Intl.DateTimeFormat(lang === "th" ? "th-TH" : "en-GB", {
    day: "numeric",
    month: "short",
    ...(a.utcOffsetMin !== undefined ? { timeZone: "UTC" } : {}),
  });
  return fmt.format(new Date(a.startTime + (a.utcOffsetMin ?? 0) * 60_000));
}

export function shortDistance(metres: number, units: Units): string {
  return units === "imperial"
    ? `${(metres / 1000 / KM_PER_MI).toFixed(1)} mi`
    : `${(metres / 1000).toFixed(1)} km`;
}

export function friendlyLabel(a: Activity, lang: Lang, units: Units): string {
  const parts = [activityDate(a, lang), sportName(a.sport, lang).label];
  const d = a.stats.distance?.value;
  if (d) parts.push(shortDistance(d, units));
  return parts.join(" · ");
}

/** "brick.fit · Ride (2/3)" for one session of a multisport file, else the filename. */
export function fileLine(name: string, a: Activity | undefined, lang: Lang): string {
  if (!a || a.sessionCount < 2) return name;
  return `${name} · ${sportName(a.sport, lang).label} (${a.sessionIndex + 1}/${a.sessionCount})`;
}
