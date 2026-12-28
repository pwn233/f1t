// Default Layout per breakpoint (SPEC §6). Editing arrives in build step 8; this is the default.

export type PanelId =
  | "summary"
  | "map"
  | "speed"
  | "heartRate"
  | "zones"
  | "altitude"
  | "power"
  | "cadence"
  | "temperature"
  | "grade"
  | "details";

export type Columns = 6 | 4 | 2;

/** Breakpoints by container width: ≥1400 → 6 columns, ≥1000 → 4, otherwise 2. */
export function columnsFor(width: number): Columns {
  return width >= 1400 ? 6 : width >= 1000 ? 4 : 2;
}

/** Row height: 72 px, 64 px on phones (container under 600 px). */
export const rowHeightFor = (width: number) => (width < 600 ? 64 : 72);

export interface PanelSize {
  id: PanelId;
  w: number;
  h: number;
}

/** Summary → Route map → Speed → Heart rate → (Zones) → Elevation → … → Details. */
export const DEFAULT_ORDER: PanelId[] = [
  "summary",
  "map",
  "speed",
  "heartRate",
  "zones",
  "altitude",
  "power",
  "cadence",
  "temperature",
  "grade",
  "details",
];

function sizeOf(id: PanelId, cols: Columns, phone: boolean): Omit<PanelSize, "id"> {
  switch (id) {
    case "summary":
      return { w: 2, h: 3 };
    case "map":
      return { w: 2, h: cols === 2 ? (phone ? 3 : 4) : 5 };
    case "speed":
    case "heartRate":
    case "altitude":
    case "zones":
      return { w: 2, h: 2 };
    case "details":
      return { w: cols === 2 ? 2 : 4, h: 3 };
    default:
      return { w: 1, h: 2 };
  }
}

export function defaultLayout(width: number, ids: readonly PanelId[]): PanelSize[] {
  const cols = columnsFor(width);
  const phone = width < 600;
  return DEFAULT_ORDER.filter((id) => ids.includes(id)).map((id) => ({
    id,
    ...sizeOf(id, cols, phone),
  }));
}
