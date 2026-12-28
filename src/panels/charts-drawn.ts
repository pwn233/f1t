// The Route map waits for the first chart to draw before loading MapLibre, so its large chunk
// never delays the charts (SPEC §9: panels drawn within 0.5 s of opening a 2-hour ride).
let resolve: () => void = () => {};
let drawn = new Promise<void>((r) => (resolve = r));

export function markChartDrawn(): void {
  resolve();
}

/** Resolves once a chart has drawn, or after `timeoutMs` (a file with no charts). */
export function afterCharts(timeoutMs = 1500): Promise<void> {
  return Promise.race([drawn, new Promise<void>((r) => setTimeout(r, timeoutMs))]);
}

/** Tests: start waiting again. */
export function resetChartsDrawn(): void {
  drawn = new Promise<void>((r) => (resolve = r));
}
