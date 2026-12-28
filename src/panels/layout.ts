// Layouts (SPEC §6): breakpoints, default sizes and order, size limits, S/M/L presets, and the
// helpers edit mode uses to resolve, move and resize panels.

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

/** A panel in a Layout: a known panel, or an extra field chart ("extra:<record field>"). */
export type PanelKey = PanelId | `extra:${string}`;
export const extraKey = (field: string): PanelKey => `extra:${field}`;
export const isExtra = (k: string): k is `extra:${string}` => k.startsWith("extra:");
export const extraField = (k: `extra:${string}`) => k.slice("extra:".length);

export type Columns = 6 | 4 | 2;
export type Breakpoint = "xl" | "lg" | "md" | "sm";

/** Breakpoints by container width: ≥1400 → 6 columns, ≥1000 → 4, ≥600 → 2, phone → 2. */
export const BREAKPOINTS: Record<Breakpoint, number> = { xl: 1400, lg: 1000, md: 600, sm: 0 };
export const COLS: Record<Breakpoint, Columns> = { xl: 6, lg: 4, md: 2, sm: 2 };

export function breakpointFor(width: number): Breakpoint {
  return width >= 1400 ? "xl" : width >= 1000 ? "lg" : width >= 600 ? "md" : "sm";
}
export const columnsFor = (width: number): Columns => COLS[breakpointFor(width)];

/** Row height: 72 px, 64 px on phones (container under 600 px). */
export const rowHeightFor = (width: number) => (width < 600 ? 64 : 72);

export interface PanelSize {
  id: PanelKey;
  w: number;
  h: number;
}

/** A positioned panel, in grid units (react-grid-layout's LayoutItem). */
export interface Item extends PanelSize {
  i: PanelKey;
  x: number;
  y: number;
}

/** Summary → Route map → Speed → Heart rate → (Zones) → Elevation → … → (extras) → Details. */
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

function sizeOf(id: PanelKey, bp: Breakpoint): { w: number; h: number } {
  const cols = COLS[bp];
  switch (id) {
    case "summary":
      return { w: 2, h: 3 };
    case "map":
      return { w: 2, h: cols === 2 ? (bp === "sm" ? 3 : 4) : 5 };
    case "speed":
    case "heartRate":
    case "altitude":
    case "zones":
      return { w: 2, h: 2 };
    case "details":
      return { w: cols === 2 ? 2 : 4, h: 3 };
    case "power":
    case "cadence":
    case "temperature":
    case "grade":
      return { w: 1, h: 2 };
    default:
      return { w: 2, h: 2 }; // extra field charts
  }
}

/** Default order for any set of keys: extras sit just above Details. */
export function orderKeys(keys: readonly PanelKey[]): PanelKey[] {
  const known = DEFAULT_ORDER.filter((id) => keys.includes(id) && id !== "details");
  const extras = keys.filter(isExtra);
  return [...known, ...extras, ...(keys.includes("details") ? (["details"] as const) : [])];
}

export function defaultLayout(width: number, keys: readonly PanelKey[]): PanelSize[] {
  const bp = breakpointFor(width);
  return orderKeys(keys).map((id) => ({ id, ...sizeOf(id, bp) }));
}

/**
 * Size limits (SPEC §6): Route map and Summary at least 2×3; Details at least 2 rows; charts
 * and placeholders 1×1 up to 8 rows.
 */
export function limits(
  id: PanelKey,
  cols: number,
): { minW: number; minH: number; maxW: number; maxH: number } {
  if (id === "map" || id === "summary")
    return { minW: Math.min(2, cols), minH: 3, maxW: cols, maxH: 12 };
  if (id === "details") return { minW: 1, minH: 2, maxW: cols, maxH: 12 };
  return { minW: 1, minH: 1, maxW: cols, maxH: 8 };
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

export function clampSize(
  id: PanelKey,
  cols: number,
  w: number,
  h: number,
): { w: number; h: number } {
  const l = limits(id, cols);
  return { w: clamp(w, l.minW, l.maxW), h: clamp(h, l.minH, l.maxH) };
}

/** S / M / L presets from the panel ⋯ menu, clamped to the panel's limits. */
export function preset(
  size: "S" | "M" | "L",
  id: PanelKey,
  cols: number,
): { w: number; h: number } {
  const want =
    size === "S" ? { w: 1, h: 2 } : size === "M" ? { w: 2, h: 3 } : { w: Math.min(cols, 4), h: 4 };
  return clampSize(id, cols, want.w, want.h);
}

/**
 * Place panels in order, each at the highest spot it fits (leftmost on ties), like a dense CSS
 * grid. Reading order then matches the given order, and nothing needs compacting.
 */
export function pack(sizes: readonly PanelSize[], cols: number): Item[] {
  const heights = new Array<number>(cols).fill(0);
  return sizes.map(({ id, w, h }) => {
    const width = Math.min(w, cols);
    let bestX = 0;
    let bestY = Infinity;
    for (let x = 0; x + width <= cols; x++) {
      const y = Math.max(...heights.slice(x, x + width));
      if (y < bestY) {
        bestY = y;
        bestX = x;
      }
    }
    for (let x = bestX; x < bestX + width; x++) heights[x] = bestY + h;
    return { i: id, id, x: bestX, y: bestY, w: width, h };
  });
}

/** Reading order: top to bottom, then left to right. */
export const readingOrder = (items: readonly Item[]) =>
  [...items].sort((a, b) => a.y - b.y || a.x - b.x);

/**
 * The Layout to show: the saved one for this breakpoint, keeping only panels that are present,
 * with any new panel appended at its default size; or the default when nothing is saved.
 */
export function resolveLayout(
  saved: readonly Item[] | undefined,
  keys: readonly PanelKey[],
  bp: Breakpoint,
): Item[] {
  const cols = COLS[bp];
  if (!saved?.length) return pack(defaultLayout(BREAKPOINTS[bp], keys), cols);
  const kept = saved
    .filter((it) => keys.includes(it.i))
    .map((it) => {
      const { w, h } = clampSize(it.i, cols, it.w, it.h);
      return { ...it, id: it.i, w, h, x: Math.min(it.x, cols - w) };
    });
  const bottom = kept.reduce((m, it) => Math.max(m, it.y + it.h), 0);
  const missing = orderKeys(keys.filter((k) => !kept.some((it) => it.i === k)));
  const added = pack(
    missing.map((id) => ({ id, ...sizeOf(id, bp) })),
    cols,
  ).map((it) => ({ ...it, y: it.y + bottom }));
  return [...kept, ...added];
}

const overlaps = (a: Item, b: Item) =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/** Settle panels in reading order: push each below anything it overlaps, then up into any gap. */
function settle(items: readonly Item[]): Item[] {
  const placed: Item[] = [];
  for (const it of readingOrder(items)) {
    const next = { ...it };
    while (placed.some((p) => overlaps(p, next))) next.y++;
    while (next.y > 0 && !placed.some((p) => overlaps(p, { ...next, y: next.y - 1 }))) next.y--;
    placed.push(next);
  }
  return placed;
}

/**
 * Swap two panels (SPEC §6): they exchange places and each keeps its size; anything a larger
 * panel now covers moves down and gaps close upward, so every other panel keeps its column.
 */
export function swapPanels(items: readonly Item[], a: PanelKey, b: PanelKey, cols: number): Item[] {
  const pa = items.find((it) => it.i === a);
  const pb = items.find((it) => it.i === b);
  if (!pa || !pb || a === b) return [...items];
  const place = (it: Item, to: Item) => ({ ...it, x: Math.min(to.x, cols - it.w), y: to.y });
  return settle(items.map((it) => (it === pa ? place(pa, pb) : it === pb ? place(pb, pa) : it)));
}

/** Swap a panel with the one before or after it in reading order (⋯ menu, WCAG 2.5.7). */
export function movePanel(items: readonly Item[], id: PanelKey, dir: -1 | 1, cols: number): Item[] {
  const order = readingOrder(items);
  const neighbour = order[order.findIndex((it) => it.i === id) + dir];
  return neighbour && order.some((it) => it.i === id)
    ? swapPanels(items, id, neighbour.i, cols)
    : [...items];
}

/** Resize a panel in place (⋯ menu S / M / L). */
export function resizePanel(
  items: readonly Item[],
  id: PanelKey,
  size: { w: number; h: number },
  cols: number,
): Item[] {
  return items.map((it) =>
    it.i === id ? { ...it, ...size, x: Math.min(it.x, cols - size.w) } : it,
  );
}
