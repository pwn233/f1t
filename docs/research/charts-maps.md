# Research: chart and map libraries for multi-file overlay

Ticket: pwn233/f1t#7 (parent map #1). Researched 2026-12-27. Branch `research/charts-maps`, never merged.

## Recommendations

| Concern | Pick | Why in one line |
|---|---|---|
| Charts | **uPlot 1.6.32** (MIT), thin custom React hook (no wrapper) | 23 KB gzip, draws 360k points in ~25 ms, built-in cross-chart cursor sync, hand-written touch is ~50 lines |
| Map | **MapLibre GL JS 6.23.x** (BSD-3) via `@vis.gl/react-maplibre` (or a thin hook) | Vector styles with a real dark theme, line layers and a moving marker are first-class, only mainstream option that pairs with a no-key free vector tile host |
| Basemap tiles | **OpenFreeMap** (`positron` light, `dark` dark) | No key, no request limit, CORS `*`, commercial use allowed, small offline downloads explicitly permitted |
| Not for default tiles | `tile.openstreetmap.org` | Policy bans offline use and prefetch, best-effort, withdrawable. Acceptable only as a clearly-labelled fallback for an online-only raster map |

Runner-ups, with the trigger that would flip the choice:

- **ECharts 6.1 (tree-shaken)** if we later want built-in zoom/brush/legend UI and accept ~199 KB gzip. It has `echarts.connect` for sync and touch dataZoom out of the box.
- **Recharts 3 (the shadcn `chart` component)** only for tiny summary charts (sparklines, histograms of lap stats), never for the 30k-point time series.
- **Leaflet 1.9.4** if we decide the ~410 KB gzip MapLibre cost or its WebGL2 requirement is unacceptable on low-end phones. Cost: no vector dark basemap without MapLibre anyway.
- **Protomaps PMTiles** (self-hosted) if OpenFreeMap is ever withdrawn. There is no free hosted Protomaps endpoint.

Key caveats the recommendation accepts:

1. uPlot is canvas, so CSS variables cannot be used directly. Colours must be read with `getComputedStyle` and passed in (series/axis `stroke` accept a function evaluated at draw time, so a theme switch is just `redraw()`).
2. uPlot 1.6.32 has no touch support in core. Mouse events only. We write a touch plugin (the official demo is ~50 lines) and must decide the scrub vs pan gesture split ourselves.
3. uPlot's last release is 2025-03-14, although `master` is committed to daily (2026-12-27). We pin 1.6.32 and treat it as stable, mature and nearly frozen.
4. MapLibre 6 is ESM-only, needs WebGL2, loads a separate 507 KB (144 KB gzip) worker file. The PWA must precache the main chunk, worker and CSS.
5. Any "overlay N files" feature in uPlot means building one aligned `[x, y1..yN]` table per metric (`uPlot.join`), x = elapsed seconds (or distance). Memory scales with files x points.

## Evidence

### 1. Size (measured, not quoted)

Method: downloaded each package's tarball from the npm registry, bundled a minimal usage with esbuild 0.28.2 (`--bundle --minify`, IIFE, React externalised for React libs), gzip level 9 (Python `gzip`). Bundlephobia was unreachable (Cloudflare challenge), so these are my own numbers. Package versions from `https://registry.npmjs.org/<pkg>` (latest on 2026-12-27).

| Library | Version | Config measured | Raw | Gzip |
|---|---|---|---|---|
| uPlot | 1.6.32 | core import | 52 KB | **23.0 KB** (+0.8 KB css) |
| Chart.js | 4.6.4 | Line controller/element, point, linear scale, tooltip, legend, decimation | 175 KB | **61.4 KB** |
| Chart.js + zoom plugin | 4.6.4 + chartjs-plugin-zoom 3.0.2 | same + pinch/pan | 197 KB | **68.3 KB** |
| visx | 4.0.0 | `@visx/xychart` XYChart, LineSeries, Axis, Tooltip, Grid (includes react-spring) | 150 KB | **~53 KB** (approx) |
| Recharts | 3.11.3 | LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer | 435 KB | **~125 KB** (approx) |
| ECharts | 6.1.0 | LineChart, Grid, Tooltip, DataZoom, AxisPointer, Legend, MarkLine, CanvasRenderer | 588 KB | **~199 KB** |
| Leaflet | 1.9.4 | shipped `leaflet.js` | 148 KB | **42.4 KB** (+3.5 KB css) |
| MapLibre GL JS | 6.23.1 | shipped `maplibre-gl.mjs` + `maplibre-gl-worker.mjs` | 1,041 + 507 KB | **270 + 144 = 414 KB** (+10.1 KB css) |

"approx": my small dependency resolver picked some older d3 minors for visx and Recharts, so treat those two as +/- 10%. Sizes do not include React. uPlot's own README says "~50 KB min" (no gzip figure) and matches my raw 52 KB ([uPlot README](https://github.com/leeoniya/uPlot/blob/master/README.md)). Leaflet's raw `leaflet.js` and the MapLibre files are the shipped dist files and are not tree-shakeable.

Sources for versions and licences: npm registry entries for `uplot` (1.6.32, MIT, 2025-03-14), `echarts` (6.1.0, Apache-2.0, 2026-05-19), `recharts` (3.11.3, MIT, 2026-11-29), `@visx/xychart` (4.0.0, MIT, 2026-06-11), `chart.js` (4.6.4, MIT, 2026-12-24), `maplibre-gl` (6.23.1, BSD-3, 2026-12-21), `leaflet` (1.9.4, BSD-2, 2023-05-18; 2.0.0-beta.6 on 2026-12-03), `react-map-gl` 8.2.0 and `@vis.gl/react-maplibre` 8.2.0 (MIT, 2026-12-24).

### 2. Chart performance, measured on this machine

Harness: 4 chart panels (speed, HR, altitude, temp) x 3 overlaid files x 30,000 points = **360,000 points**, 700x160 px each, 1 px lines, cursor events synthetically dispatched 240 times across chart 1 (60 for Recharts), cursor must propagate to the other three. Chrome 152 on Windows 11, 16 cores, devicePixelRatio 1, run in an automated preview tab that was not on screen. Code: build entries in the scratchpad, not committed.

| Library | Construct + first draw (4 charts) | Per-event sync handler, median / p95 | Frame time after event, median |
|---|---|---|---|
| uPlot 1.6.32 (`cursor.sync`) | **25 ms** | 0.1 / 0.1 ms | 5.6 ms (rAF cadence floor) |
| ECharts 6.1.0 (`connect`, `sampling:'lttb'`, `large:true`) | 412 ms | 0.7 / 1.4 ms | 5.5 ms |
| Chart.js 4.6.4 (LTTB decimation to 700 samples, hand-rolled sync via `setActiveElements`) | 81 ms | 0 / 0.1 ms (work is rAF-deferred) | 21.9 ms |
| Recharts 3.11.3 (`syncId`, SVG, no downsampling) | **1,241 ms** | 0.2 / 0.5 ms | 36.3 ms |

Caveats, honestly stated: (a) the tab was hidden, so rAF/timer throttling inflated `p95` frame times to ~1,000 ms for Chart.js and Recharts and made my "create incl. 2 rAFs" figure meaningless (3-4 s for every library); I therefore report the synchronous construct+draw time and the median frame time only. (b) Sync was verified to actually move the cursor on the other charts for uPlot (4/4 cursors moved) and Recharts (4/4 tooltips visible); not visually verified for ECharts and Chart.js. (c) One machine, one run each, no phone. Read it as an order-of-magnitude ranking: uPlot << Chart.js ~ ECharts < Recharts. A mid-range phone will be several times slower than this desktop. (d) ECharts and Chart.js ran with downsampling on (their docs recommend it), uPlot and Recharts drew all 30k points.

Vendor-side corroboration (uPlot's own README, benchmark dated 2023-03-11, Chrome 113): "an interactive chart containing 166,650 data points" renders in 25 ms; streaming 3,600 points at 60 fps uses ~10% CPU / 12.3 MB for uPlot against 40% / 77 MB for Chart.js and 70% / 85 MB for ECharts; and "may begin to struggle beyond 100k in-view points" ([README](https://github.com/leeoniya/uPlot/blob/master/README.md)). That last limit matters: 10 overlaid 3-hour files is ~100k points per metric chart, so plan for downsampling at high file counts.

Recharts: SVG only; issue threads report lag at ~6-8k points (e.g. [#941 "How many data points are reasonable?"](https://github.com/recharts/recharts/issues/941), [#1356](https://github.com/recharts/recharts/issues/1356)). My run survived 30k points because v3 emits one `<path>` per line (461 DOM nodes total), but its 1.2 s mount and ~36 ms frames are not acceptable for four synced panels on a phone.

Chart.js official guidance: pre-parsed data (`parsing:false`), `normalized:true`, decimation plugin, disable animations ([performance docs](https://www.chartjs.org/docs/latest/general/performance.html); source `docs/general/performance.md`). Decimation requires `indexAxis:'x'`, a line dataset, a `linear` or `time` x scale and `parsing:false`, and triggers only above `4 x canvas width` points ([decimation docs](https://github.com/chartjs/Chart.js/blob/master/docs/configuration/decimation.md)).

ECharts: `series.sampling` supports `lttb`, `average`, `min`, `max`, `minmax` (since v5.5.0), off by default ([echarts-doc `series/line.md`](https://github.com/apache/echarts-doc/blob/master/en/option/series/line.md)).

### 3. Synced cursor across instances

| Library | Mechanism | Notes |
|---|---|---|
| uPlot | `cursor.sync: { key }` on every instance; `uPlot.sync(key)` pub/sub; `match` functions pair x/y scales and, optionally, series by index or label; `setSeries:true` also syncs series focus ([sync-cursor demo](https://github.com/leeoniya/uPlot/blob/master/demos/sync-cursor.html), `uPlot.d.ts` `Cursor.Sync`) | Built in. Programmatic drive from the map: `u.setCursor({left, top})` and `u.posToIdx(left)`. Charts need the same x scale values (we use elapsed seconds). |
| ECharts | `chart.group = 'g'; echarts.connect('g')` or `echarts.connect([a, b])` "Connects interaction of multiple chart series" ([echarts-doc `api/echarts.md`](https://github.com/apache/echarts-doc/blob/master/en/api/echarts.md)) | Built in, also links dataZoom. `dispatchAction({type:'showTip'})` for external drive. |
| Recharts | `syncId` prop on charts | Built in, verified working in my harness. |
| Chart.js | none built in | Hand-roll via `chart.setActiveElements()` ("Sets the active (hovered) elements for the chart", [API docs](https://github.com/chartjs/Chart.js/blob/master/docs/developers/api.md)) plus tooltip active elements, then `update('none')` per chart. This was the slowest custom path in my run. |
| visx | none built in | Share the hovered index in React state/context yourself (not verified against visx docs; no built-in cross-chart sync found). |

### 4. Touch (pan / zoom / scrub on phones)

- **uPlot**: README features list "Zoom with auto-rescale" and "Cursor sync for multiple charts" but touch zoom is listed as an external plugin; core source (`uPlot.esm.js` 1.6.32) registers only `mousemove`/`mousedown`/`mouseleave`, no touch or pointer events. The official [zoom-touch demo](https://github.com/leeoniya/uPlot/blob/master/demos/zoom-touch.html) is a ~50-line plugin using `touchstart/touchmove/touchend` on `u.over`, `touch-action: none`, two-finger pinch (zoom anchored on finger midpoint) and one-finger drag (pan) via `u.setRange`. A scrub-the-cursor gesture would call `u.setCursor` from the same plugin. Cost: we own the gesture design (one finger scrub vs one finger pan vs page scroll vs grid-resize handles).
- **ECharts**: `dataZoom` "inside" supports touch: "Mobile: when touches and moved with two fingers in coordinates on touch screens" ([echarts-doc `data-zoom-inside.md`](https://github.com/apache/echarts-doc/blob/master/en/option/component/data-zoom-inside.md)). Best out-of-the-box touch of the group.
- **Chart.js**: `chartjs-plugin-zoom` 3.0.2 supports pinch (its bundle contains `pinchStartDistance`, `pinchX/Y` options) and pan; adds 7 KB gzip in my build.
- **Recharts / visx**: no zoom; pointer events only.

### 5. Theming via CSS variables

- **Recharts / visx (SVG)**: can take `stroke="var(--chart-1)"` directly. shadcn's `chart` component is Recharts 3 and maps keys to `var(--chart-1)` tokens with `:root` / `.dark` values ([shadcn chart docs](https://ui.shadcn.com/docs/components/radix/chart)). This is the one genuine advantage of the SVG pair and is why Recharts remains useful for small panels.
- **uPlot / ECharts / Chart.js (canvas)**: canvas 2D cannot resolve `var()`. Read tokens with `getComputedStyle(el).getPropertyValue('--chart-1')`. uPlot series/axis/grid `stroke` and `fill` accept `(self, idx) => color` ([`uPlot.d.ts`](https://github.com/leeoniya/uPlot/blob/master/dist/uPlot.d.ts) `Axis.Stroke`, `Series.Stroke`), so colours are re-resolved on every draw; on theme change call `redraw()` on each instance. ECharts and Chart.js need `setOption`/`update` with fresh colours.

### 6. React integration

- uPlot: `uplot-react` 1.2.4 exists (peer `react >=16.8.6`, `uplot ^1.6.32`, last published 2025-07-05, third-party). We recommend a 40-line own hook (create in effect, `ResizeObserver` -> `setSize`, `setData` on data change, destroy on unmount) because we need synced instances, plugins and shared theme redraws.
- ECharts: `echarts-for-react` 3.1.0 (peer echarts up to ^6). Not needed if chosen; a hook is equally easy.
- MapLibre: `@vis.gl/react-maplibre` 8.2.0 (peer `maplibre-gl >=4.0.0`, `react >=16.3`). `react-map-gl` 8 still ships the MapLibre entry as `react-map-gl/maplibre` ([react-map-gl README](https://github.com/visgl/react-map-gl/blob/master/README.md)). Leaflet: `react-leaflet` 5.0.0 requires React 19 and Leaflet ^1.9 but is licensed **Hippocratic-2.1**, which is not an OSI open-source licence (npm registry `license` field). Worth knowing before adopting.

### 7. Other chart libraries considered

- **lightweight-charts 5.4.0** (TradingView, Apache-2.0, ~3 MB unpacked): finance-oriented, primarily time-based x axis (distance axis for compare not verified). Rejected as a poor fit.
- **Highcharts 13** ("https://www.highcharts.com/license") and **ApexCharts 8** (custom `LICENSE.md`): non-MIT licences, large. Rejected.
- **Observable Plot 0.6.19** (ISC): static SVG, no cursor sync story. Rejected.
- **dygraphs 2.2.2**: canvas, fast, but legacy API and no React story. Rejected.
- **visx 4.0.0**: SVG, ~53 KB gzip, you assemble everything yourself; last push 2026-06-22. Same SVG scaling limit as Recharts.

### 8. Maps

#### Size and fit

Leaflet 1.9.4: 42 KB + 3.5 KB css gzip, DOM/raster-first, polylines are SVG by default and need a Canvas renderer for long tracks (Path `renderer` option, [Leaflet reference](https://leafletjs.com/reference.html)), `Polyline.smoothFactor` simplifies per zoom. The stable release is from 2023-05-18; 2.0.0-beta.6 (2026-12-03) is pre-release on the same repo ([GitHub releases](https://github.com/Leaflet/Leaflet/releases)).

MapLibre GL JS 6.23.1: 414 KB gzip JS (270 main + 144 worker) + 10 KB css. v6.0.0 breaking changes ([CHANGELOG](https://github.com/maplibre/maplibre-gl-js/blob/main/CHANGELOG.md)): ESM-only distribution, CSP bundle removed, worker loaded as a real URL (so `worker-src blob:` no longer needed), **WebGL (v1) support removed, WebGL2 required**. Under Vite the OpenFreeMap quick start shows the worker setup (`setWorkerUrl(workerUrl)` with `maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url`) ([OpenFreeMap quick start](https://openfreemap.org/quick_start/)). The repo is active (pushed 2026-12-27).

Its size is the main cost; mitigations are code-splitting the map panel and the fact that a PWA downloads it once and precaches it.

#### Drawing multiple tracks, hover marker sync

- MapLibre: one GeoJSON `LineString` source + `line` layer per file, colours per file from CSS tokens. GeoJSON source options: `tolerance` (default 0.375, "Douglas-Peucker simplification tolerance (higher means simpler geometries and faster performance)"), `maxzoom` 18, and `lineMetrics: true`, "required for line layers that specify `line-gradient` values" ([style spec](https://github.com/maplibre/maplibre-style-spec/blob/main/src/reference/v8.json)). That enables colouring a track by speed/HR with `line-gradient` and `["line-progress"]` (JS support since 0.45.0). 30k vertices per track is routine because geojson-vt tiles and simplifies on a worker.
- Hover marker sync: a one-feature GeoJSON `circle` layer updated with `setData` (or a `Marker.setLngLat`) per cursor event; reverse direction (map hover -> chart) needs a nearest-point lookup, `kdbush` (already a MapLibre dependency) is fine for that.
- Leaflet can do the same with `L.polyline` + `L.circleMarker`, but with Canvas renderer and simplification tuning, and gradient-by-metric lines are not built in (not verified for plugins).

#### Free tile options

| Source | Key needed | Public app OK | Dark | Offline / caching | Notes |
|---|---|---|---|---|---|
| **OpenFreeMap** (vector) | No | Yes: "there are no limits on the number of map views or requests", no registration/keys, commercial use "Yes" ([home](https://openfreemap.org/)) | Styles `liberty`, `bright`, `positron`, `dark`, `fiord` at `https://tiles.openfreemap.org/styles/<name>` (I confirmed HTTP 200 for each, `3d` is 404; style JSON has `access-control-allow-origin: *` and `Cache-Control: max-age=86400`) | Allowed: each download at most 3,000 tiles and 50 MB, max 4 parallel requests, larger areas split into separate user-started downloads; web apps need no User-Agent ([ToS](https://openfreemap.org/tos/)) | No SLA, "may discontinue it at any time without notice". Attribution required (MapLibre adds it automatically). Self-hostable, weekly planet in MBTiles/PMTiles. Custom styles must be self-hosted. |
| **tile.openstreetmap.org** (raster) | No | Yes for ordinary websites, with conditions: accurate `Referer`, attribution bottom-right, honour cache or cache >= 7 days ([OSMF tile policy](https://operations.osmfoundation.org/policies/tiles/)) | No dark style (CSS-filter hack only) | **"Offline use is not permitted on tile.openstreetmap.org."** Prefetch/bulk download prohibited ("any pre-emptive fetching of tiles other than those a user is actively viewing") | "Our tile servers are not [free for everyone]", best effort, no SLA, "access may be withdrawn at any point". GitHub Pages is not mentioned, a static site sending a Referer is treated as a website. |
| **vector.openstreetmap.org** | No | In principle yes, similar rules | not checked | Bulk/offline prohibited ([vector policy](https://operations.osmfoundation.org/policies/vector/)) | Best effort; do not hard-code the URL |
| **Protomaps** (PMTiles) | n/a | No free hosted endpoint is documented; docs discourage hotlinking and say copy the tileset to your own storage ([downloads](https://docs.protomaps.com/basemaps/downloads), [deploy](https://docs.protomaps.com/deploy/)) | Flavors `light`, `dark`, `white`, `grayscale`, `black` ([flavors](https://docs.protomaps.com/basemaps/flavors)) | Fully offline-capable (single file, HTTP Range) | Planet ~120 GB, so we would have to host extracts, which does not fit "only tiles are fetched" for arbitrary rides. Fine as a self-host fallback. |
| **CARTO** basemaps | **Yes** | Free keys only for non-commercial up to 5M tiles/month ([basemap-styles README](https://github.com/CartoDB/basemap-styles/blob/master/README.md)) | Dark Matter | n/a | A key in a public client bundle conflicts with the keyless premise. Rejected. |

Implication for OSM: the policy bans offline use and prefetch on the main tile server, so the PWA cannot offer "offline maps" from `tile.openstreetmap.org`, and runtime-caching beyond ordinary HTTP caching is a grey area we should avoid. OpenFreeMap is the only keyless, dark-theme-capable source whose published terms explicitly allow limited offline tile downloads.

#### Offline / PWA behaviour

- App shell, MapLibre main chunk, **worker** and CSS must be precached (v6 loads the worker from its own URL).
- Tiles and style JSON: runtime `CacheFirst` with Workbox `ExpirationPlugin` (`maxEntries`, `maxAgeSeconds`; needs a custom `cacheName`) ([Workbox expiration](https://developer.chrome.com/docs/workbox/modules/workbox-expiration)). Keep it bounded and user-initiated if we do "save this area" so we stay within OpenFreeMap's 3,000 tiles / 50 MB per download. Sprites and glyph PBFs referenced by the style also need caching for the map to render offline.
- Files are parsed locally, so charts need no network at all. Only the basemap degrades offline: render the tracks on a blank background (the line layers still work) when tiles fail.

## Open questions this raises for the map

1. **Compare x-axis**: elapsed time vs distance. uPlot needs aligned x arrays across files (`uPlot.join`), and distance-based alignment means interpolating each file onto a shared grid. Needs a ticket.
2. **Touch gesture arbitration** on a phone inside resizable grid panels: scrub (one finger), pan/zoom (two fingers), page scroll, grid drag/resize handles. uPlot gives us none of this for free.
3. **Downsampling policy** when many files are open (uPlot degrades past ~100k in-view points per its README), and whether it runs in a worker.
4. **WebGL2 floor**: MapLibre 6 drops WebGL1. Need a fallback decision for unsupported devices (track-only canvas, or Leaflet).
5. **Offline basemap UX**: do we ship "save visible area" (OpenFreeMap limits apply) or just degrade to tracks-only?
6. **Theming**: canvas charts need a small helper that resolves CSS tokens and redraws on theme change, plus an IBM Plex Mono font for canvas text (`font` option on uPlot axes).
