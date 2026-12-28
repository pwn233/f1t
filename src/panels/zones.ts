// Intensity zones on charts (SPEC §8): a single file's heart rate, power and temperature lines take
// the colour of the zone their value is in, on a green → yellow → orange → red scale.

/** Zone colours, lowest to highest intensity (CSS variables, each ≥ 3:1 on the background). */
export const ZONE_VARS = ["--zone-1", "--zone-2", "--zone-3", "--zone-4", "--zone-5"] as const;

/** Temperature has no zones in FIT files: fixed upper bounds in °C (cool → hot). */
export const TEMPERATURE_BOUNDS_C = [15, 22, 28, 34];

/**
 * Colour stops for a vertical gradient over the y-range `min..max`: each zone's colour holds from
 * its lower to its upper boundary, with hard edges between zones. `bounds` are the zones' upper
 * boundaries, ascending; values above the last one take the next zone, capped at the top colour.
 */
export function zoneStops(
  bounds: readonly number[],
  min: number,
  max: number,
): { offset: number; zone: number }[] {
  const top = ZONE_VARS.length - 1;
  const at = (v: number) => Math.min(1, Math.max(0, (v - min) / (max - min)));
  const stops: { offset: number; zone: number }[] = [];
  let prev = 0;
  bounds.forEach((b, i) => {
    const zone = Math.min(i, top);
    stops.push({ offset: prev, zone }, { offset: at(b), zone });
    prev = at(b);
  });
  const last = Math.min(bounds.length, top);
  stops.push({ offset: prev, zone: last }, { offset: 1, zone: last });
  return stops;
}
