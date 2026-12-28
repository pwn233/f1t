# f1t v1 spec

A lightweight, browser-only web app that opens `.fit` activity files (one or several, with compare) and shows them as an editable dashboard of panels, from phone to wide desktop.

- **Status:** locked for build, 2026-12-28.
- **Source of truth:** every decision below links to the ticket that holds its detail on the planning map, [Wayfinder: f1t, a FIT file viewer web app](https://github.com/pwn233/f1t/issues/1). If this file and a ticket disagree, the later ticket comment wins; please fix this file.
- **Vocabulary:** terms in **bold** are defined in [GLOSSARY.md](GLOSSARY.md). Use them in code and UI copy.

---

## 1. Product principles

- **Private by design.** FIT files are decoded on the device and never uploaded. The only network traffic is the app itself, fonts (self-hosted) and map tiles.
- **Lightweight.** First-load JavaScript ≤ 150 KB gzip; everything heavy loads lazily.
- **Mobile first, every size.** Priority: phone → tablet → desktop → wide desktop.
- **Installable and offline.** A PWA; charts work fully offline, maps degrade gracefully. **Updates (v0.2.1):** a new version takes over as soon as it has downloaded and the open page reloads into it once (open files and the Layout restore); a first visit never reloads. v0.2.0 waited until every f1t tab was closed, so a reload kept showing the old version.
- **Minimal, clean, monospace.** IBM Plex Mono throughout, the "Paper" visual language.

## 2. Screens and navigation

Source: [Research: responsive navigation pattern](https://github.com/pwn233/f1t/issues/4), [Prototype: wireframes for Landing, Viewer and Settings](https://github.com/pwn233/f1t/issues/12).

- **One screen, no router.** **Landing** is the **Viewer** with no **Open files**. Settings is a sheet, not a page.
- **Top bar (every size):** wordmark `f1t` · hidden-panels button (when any) · ⚙ Settings (v0.2: no Edit/Done; editing is always on, §6).
- **Viewer structure:** top bar → **File card** → panel grid.
- **Drawer rule (app-wide):** anything that is a dropdown or popover on desktop is a **bottom drawer on phone and tablet** (row ⋯ menu, panel ⋯ menu, session picker, Raw-messages file picker, Settings). **Modal rule (v0.2):** a modal surface (Settings, the full-screen map) is a **centred dialog on desktop** (fades and grows from 95% in 150 ms) and a **bottom drawer on phone and tablet** (slides fully in, 400 ms; grab bar; swipe down to close, except while panning the map or scrubbing). "Desktop" means a fine pointer and a window at least 1000 px wide. Source: [Prototype: dialog on desktop, drawer on phone and tablet](https://github.com/pwn233/f1t/issues/27).
- **Settings sheet:** a dialog over the Viewer on desktop, a bottom drawer on phone and tablet (Modal rule above). Contents: Theme (Auto / Light / Dark) · Units (Metric / Imperial) · Temperature (°C / °F) · Language (English / ไทย; English default) · Smoothing (Off / 5 s / 30 s; default 5 s) · Reset panel layout · App version + build · GitHub link (opens in a new tab).
- **Landing (variant B of the wireframes):** the whole screen is a drop target. Big "DROP .FIT" type, **Choose files**, **Try a sample ride**, and a "Last opened · Reopen" row at the bottom when IndexedDB has files.
- **PWA standalone:** no browser back button exists, so every sheet and drawer has a visible close control; use `viewport-fit=cover` and safe-area insets.

### 2.1 File card

Source: [Research: open-files bar pattern](https://github.com/pwn233/f1t/issues/5), [Prototype: wireframes](https://github.com/pwn233/f1t/issues/12).

- **One file:** a single header (colour dot, friendly label, raw filename secondary). Not clickable, no chevron; inline ⇄ Change, × Remove, + Add.
- **2+ files, collapsed:** **Primary file** header + "+N files" badge with colour dots + ▾.
- **2+ files, expanded:** header becomes "●●● N files open ▴"; each file is listed once inside the **same card** (one surface, divider-separated rows), primary first with a `primary` tag, then "+ Add file to compare" as the last row. Expansion pushes panels down at every size.
- **Row ⋯ menu:** Replace, Show/Hide, Make primary, Remove.
- **Friendly label:** `26 Dec · Ride · 47.1 km` (date · sport · distance); raw filename secondary.
- Problems with an open file show as a **row ⚠** (see §7).

## 3. Files, compare and the Baseline

Source: [Grilling: how compare works](https://github.com/pwn233/f1t/issues/9).

- **No compare mode.** Two or more **Visible files** are overlaid automatically; Show/Hide controls what is drawn.
- **Max 4 Open files.** Dropping or picking **adds**; over the max, add until full and report the rest. Replace only via ⇄.
- **Duplicates allowed** (same file twice gets its own colour and letter).
- **Same sport only,** by the FIT `sport` field (any sub-sport). Files of another sport are rejected with a toast; the sport is set by the files currently open.
- **Primary file:** the first opened; "Make primary" in the row menu; removing it promotes the next. It stays primary while hidden.
- **Baseline:** the Primary file when visible, otherwise the next Visible file in list order. Its length sets the chart x-range. Longer compared files are **Cropped** with an in-panel note ("A cropped: 34.0 km beyond the primary file not shown"); shorter ones end early.
- **Alignment:** one global **Distance | Time** toggle, default Distance; Time means **Moving time**. Also applies with one file.
- **Colours:** stable colour + letter per file while open; a freed slot goes to the next file added; one file draws in the ink colour. See §8 for values.
- **Persistence:** reload restores all open files from IndexedDB with primary and hidden state.

## 4. Panels

Source: [Grilling: metric catalogue](https://github.com/pwn233/f1t/issues/10), [Grilling: empty, error and partial-file states](https://github.com/pwn233/f1t/issues/13).

- **Core panels (always in the Layout, full size):** Summary, Route map, Details, and seven metric charts: Speed/Pace, Heart rate, Elevation, Power, Cadence, Temperature, Grade. When no Visible file has the data, a Core panel shows a **Placeholder** ("No power data in this file"). Any panel can be hidden from its ⋯ menu.
- **Adaptive panels:** Zones (only when the file has `time_in_zone`) and extra field charts (any other numeric `record` field, including developer fields, added from the hidden-panels button, §6).
- **Metric charts:** one panel per metric; uPlot with shared cursor across panels. In compare, a chart shows if any Visible file has the metric; the legend names files lacking it ("B: no heart rate").
- **Cursor readout:** each chart header shows the value at the cursor, one per Visible file, as ink text beside the file's dot and letter. No floating tooltip. ←/→ scrubs a focused chart.
- **Lap lines:** thin vertical lines L1, L2… when a file has 2+ laps; in compare, the Baseline's laps only.
- **Speed vs pace by sport:** speed (km/h) for cycling and other sports; pace (min/km) for running, walking, hiking; pace per 100 m for swimming.
- **Smoothing:** global setting, default 5 s.
- **Summary stats (in order, each Adaptive):** Distance · Moving time · Elapsed time · Avg speed/pace · Max speed/pace · Ascent · Descent · Avg HR · Max HR · Avg power · Normalized power · Avg cadence · Calories · Avg temp. Hidden when missing or zero where zero is implausible (e.g. `normalized_power = 0`). In compare: one column per file, whole-file values, small Δ against the Baseline under each non-baseline value.
- **Computed stats:** use the device's `session`/`lap` values when present; compute from records only when missing, always marked with a muted "≈" and a "Computed by f1t" hint.
- **Details:** collapsible Sections: Laps (one table per file), Device (one line per file), Raw messages (one file at a time via a file picker; render every decoded message by name and count, including unmapped ones).

## 5. Route map

Source: [Research: chart and map libraries](https://github.com/pwn233/f1t/issues/7), [Grilling: map engine and basemap](https://github.com/pwn233/f1t/issues/14).

- **MapLibre GL JS 6.x, lazy-loaded** (chunk, worker and CSS load only when a Route map is on screen; PWA caches them after first use).
- **Basemap: OpenFreeMap** (keyless). `liberty` in light theme, `dark` in dark theme. Attribution shown.
- **Tracks:** every Visible file in full, in its colour and dash pattern, 3.5 px, with an outline (casing): white in light, black in dark, about 7 px. Start/finish markers. Cursor shows one marker per track.
- **Two-way sync:** chart cursor → markers; tap/hover on a track → shared cursor (nearest-point lookup).
- **Controls:** zoom + / −, fit to tracks, start/finish markers, full screen.
- **Touch:** the panel is a static preview (page scrolls freely); a tap opens a **full-screen map drawer** with full gestures and a slim scrub strip (selectable metric + distance, time, value readout).
- **Desktop:** interactive in place (drag to pan, Ctrl/⌘ + wheel to zoom); full-screen button opens the same expanded view.
- **No WebGL2:** draw tracks on a blank background with "Map background unavailable on this device".
- **Offline:** bounded runtime cache of tiles, style, sprites and glyphs from earlier views (within OpenFreeMap's terms); otherwise tracks on a blank background. No "save area" in v1.

## 6. Panel editing and layout

Source: [Research: panel grid](https://github.com/pwn233/f1t/issues/3), [Prototype: panel editing and resize interaction](https://github.com/pwn233/f1t/issues/11), [Grilling: default layout per breakpoint](https://github.com/pwn233/f1t/issues/18).

- **react-grid-layout 3.1** `Responsive`, one saved Layout per breakpoint.
- **Always-on editing (v0.2; replaces v1's explicit Edit mode).** No Edit/Done, edit toolbar or bottom dock. Source: [Grilling: panel editing without Edit mode](https://github.com/pwn233/f1t/issues/31).
  - **Swap:** dropping a Panel on another exchanges their places, each keeping its size; the grid closes any gaps.
  - **Desktop:** drag from the **⠿ handle** in the header only; the handle, the **⋯ menu** and the **corner grip** (three-line diagonal mark, 44 px area, dark on hover/drag) are **always visible**. Snaps to the grid.
  - **Phone and tablet:** **Lift** with a long-press anywhere on a Panel (about 400 ms, holding still; moving earlier scrolls or scrubs); a short vibration where supported, the Panel scales up slightly with a shadow and follows the finger, the Panel under it highlights as the swap target, release Swaps, near the screen edge auto-scrolls, release outside any Panel cancels. The ⋯ menu and grip are always visible.
  - **Size** (e.g. `2×3`) shows only while resizing.
- **Panel ⋯ menu (non-drag route, WCAG 2.5.7):** Move earlier / later (Swap with the previous / next Panel in reading order), Size S / M / L, Hide.
- **Hidden panels button:** an eye-off icon button with a count badge in the top bar, beside Settings, shown only when Panels are hidden or the file offers extra field charts; opens a list (with each Panel's icon) to show or add them (dropdown on desktop, drawer on phone and tablet).
- **Reset** (in Settings) restores defaults for **all widths**, applies immediately, shows an **Undo** toast (about 5 s).
- **Breakpoints by container width:** ≥1400 px → 6 cols · ≥1000 → 4 · ≥600 → 2 · phone → 2. Row height 72 px (64 px on phones).
- **Size limits:** Route map and Summary min 2 cols × 3 rows on any grid of 2+ columns; Details min 2 rows; charts and placeholders 1×1 up to 8 rows. S/M/L presets clamp to these.
- **Default order (every width):** Summary → Route map → Speed → Heart rate → Elevation → Power → Cadence → Temperature → Grade → Details. Zones (when present) after Heart rate at 2×2; extra field charts 2×2 just above Details.

| Panel                              | Wide (6) | Desktop (4) | Tablet (2) | Phone (2) |
| ---------------------------------- | -------- | ----------- | ---------- | --------- |
| Summary                            | 2×3      | 2×3         | 2×3        | 2×3       |
| Route map                          | 2×5      | 2×5         | 2×4        | 2×3       |
| Speed, Heart rate, Elevation       | 2×2      | 2×2         | 2×2        | 2×2       |
| Power, Cadence, Temperature, Grade | 1×2      | 1×2         | 1×2        | 1×2       |
| Details                            | 4×3      | 4×3         | 2×3        | 2×3       |

**Build notes (found in the prototype):**

- react-grid-layout's CSS hides resize handles (`opacity: 0`) until `:hover`, so they are invisible on touch. Override: `.react-grid-item > .react-resizable-handle.grip { opacity: 1 }`.
- `Responsive` does not fire `onBreakpointChange` for the initial breakpoint; derive the breakpoint from the measured width.
- Pass `enableUserSelectHack: false` and use `user-select: none` on the grid while editing.

## 7. Files that aren't clean, and messages

Source: [Grilling: empty, error and partial-file states](https://github.com/pwn233/f1t/issues/13), [Research: FIT decoding](https://github.com/pwn233/f1t/issues/2).

- **Surfaces:** **toasts** for one-off action results (bottom on touch, bottom-right on desktop, about 5 s, Undo where relevant, also on Landing); **row ⚠** in the File card for lasting problems (details in the row ⋯ menu); **in-panel note** for cropping.
- **Toast wording:** file name + reason + fix, one line; several rejections from one drop are grouped with "Details". Examples: "Not added: run.fit is running, open files are cycling." · "Not added: 1 file, max 4 open. Remove one first." · "Couldn't read ride.gpx: not a FIT file."
- **Truncated file:** open recovered data (header-size patch, then parse with `force: true`); row ⚠ "Incomplete file: data ends at 1:12:40".
- **Unreadable / not FIT:** reject with a toast naming the file.
- **Non-activity FIT** (course, workout, settings, monitoring): reject naming the type ("ROUTE.fit is a course file. f1t opens activity files.").
- **Checksum mismatch:** open normally; subtle row ⚠ saying values may be off.
- **Multisport:** session picker lists sessions (sport, distance, moving time); pick several of the same sport within the max; each becomes its own Open file labelled "brick.fit · Bike (2/3)".
- **Large files:** no size limit; "Reading…" state on the file row if decoding takes over about 300 ms.
- **Restore failure on reload:** Landing + toast "Couldn't restore last files. Open them again."; delete the failed stored data; layout and settings still restore.

## 8. Visual design ("Paper")

Source: [Prototype: visual design language](https://github.com/pwn233/f1t/issues/16), amended by [Grilling: performance and accessibility targets](https://github.com/pwn233/f1t/issues/19).

Warm off-white, hairline borders, flat (no shadows), compact.

| Token                  | Light                                             | Dark                                              |
| ---------------------- | ------------------------------------------------- | ------------------------------------------------- |
| background / card      | `#f7f6f2`                                         | `#161614`                                         |
| foreground (ink)       | `#1c1b19`                                         | `#ecebe6`                                         |
| muted text             | `#716F68`                                         | `#8f8d86`                                         |
| border (1 px hairline) | `#dcdad3`                                         | `#34332f`                                         |
| soft fill              | `#efede6`                                         | `#21201d`                                         |
| primary button         | ink fill, background text                         | ink fill, background text                         |
| warning text / fill    | `#a15c00` / `#fbefdc`                             | `#f0b35a` / `#2f2416`                             |
| file A (orange)        | `#BD8300`                                         | `#E69F00`                                         |
| file B (sky blue)      | `#1D96DB`                                         | `#56B4E9`                                         |
| file C (green)         | `#009E73`                                         | `#009E73`                                         |
| file D (vermillion)    | `#D55E00`                                         | `#D55E00`                                         |
| chart accent (v0.2)    | `#2563C9`                                         | `#6EA8FF`                                         |
| zones Z1–Z5 (v0.2)     | `#2E8540` `#5F8A12` `#A37800` `#C8620E` `#C62F22` | `#4CC26B` `#A9D63F` `#F2C230` `#FF9A3D` `#FF6B5A` |

- **Panel icons (v0.2):** every Panel title has a small muted lucide icon before it (Summary LayoutList, Route map Map, Speed/Pace Gauge, Heart rate HeartPulse, Zones ChartColumn, Elevation Mountain, Power Zap, Cadence RotateCw, Temperature Thermometer, Grade TrendingUp, Details ListTree, extra field charts Activity); the same icons appear in loading skeletons and the hidden-panels list. Icons come from lucide (`lucide-react`) throughout the app.
- **Tooltips (v0.2):** desktop only, shadcn-style on Base UI Tooltip (ink, after 500 ms hover or on keyboard focus): every icon-only control (File card Change / Remove / Add, Settings, the hidden-panels button, every ⋯, dialog ✕, the map's zoom / fit / markers / full-screen toolbar), the ⠿ handle ("Drag onto a panel to swap"), the resize grip, "≈ computed" stats and zone limits. No native `title` anywhere. Phone and tablet get no tooltips (drawer rule, §2): zone limits show under each zone name and Summary adds a "≈ Computed by f1t" footnote; screen readers always get the text. Source: [Prototype: Base UI tooltips instead of native title](https://github.com/pwn233/f1t/issues/33).
- **Non-colour cues per file:** letter A–D and dash pattern (solid, dashed, dotted, dash-dot) on charts and map.
- **Chart colours (v0.2):** with one file, heart rate, power and temperature lines take the colour of the zone their value is in, green → yellow → orange → red (the file's own HR and power zones; temperature ≤ 15, 22, 28, 34 °C, then hotter); other charts use the chart accent. Compare keeps per-file colours and dashes, no zones. Zones panel bars use the same scale for one file. Lap lines are thin, dotted and faded, labelled in a strip above the plot. Every zone colour and the accent are ≥ 3.7:1 on the background. Source: [Prototype: light-theme chart legibility](https://github.com/pwn233/f1t/issues/29).
- **Scroll hints (v0.2):** no scrollbars, on panels, dialogs, drawers or the page. Content fades out over 28 px towards any edge that still has more (Summary, Zones, Details and its tables, Settings, the session picker), and the page fades under the top bar and at the bottom of the screen; the hints follow the scroll position. Scrollable panels stay focusable (Tab, then the arrow keys) and drop the fade while keyboard-focused so the focus ring shows in full. Source: [Prototype: scroll hints with hidden scrollbars and edge fades](https://github.com/pwn233/f1t/issues/30).
- **Shape and density:** radius 6 px cards / 4 px controls; panel padding 10 px; grid gap 8 px; 40 px min control height; 44 px for the grip and primary touch targets.
- **Type:** IBM Plex Mono (400 body, 500 labels and values, 700 wordmark); IBM Plex Sans Thai for Thai via `unicode-range`. Stat values 16 px/500, tabular numerals; panel titles 12 px/500; units muted.
- **Components:** Placeholder = dashed hairline box, muted centred text. Row ⚠ = warning text on warning fill. Toast = inverted (ink background), radius 6 px.
- **Number formats:** h:mm:ss (m:ss under an hour); distance 2 decimals; speed 1 decimal; pace m:ss; HR, power, cadence, elevation, temperature as integers. Thai uses the same digits. Imperial: mi, mph, min/mi, ft.

## 9. Accessibility and performance targets

Source: [Grilling: performance and accessibility targets](https://github.com/pwn233/f1t/issues/19).

- **WCAG 2.2 AA.** Text 4.5:1, chart lines and UI 3:1 (the tokens above pass in both themes). Full keyboard access in reading order; ←/→ chart scrubbing; panel move/resize via the ⋯ menu; visible ink focus ring; Esc closes drawers, dialogs and popovers. **Reduced motion (v0.2): fades only:** drawers and dialogs fade without sliding or scaling (a drawer still follows a swipe), tooltips fade, a lifted panel follows the finger without growing, panels rearrange and edge fades switch instantly, and the loading shimmer stops. Source: [Reduced motion: fades only](https://github.com/pwn233/f1t/issues/44).
- **First-load JS ≤ 150 KB gzip** (React, Base UI, shell). Lazy: decoder (in a Web Worker), uPlot, each panel, MapLibre.
- **Speed (mid-range Android, 4G):** Landing usable ≤ 2 s first visit, ≤ 1 s repeat; panels drawn ≤ 0.5 s after opening a 2-hour ride.
- **Loading states (v0.2):** while a file is read, the grid shows each panel's frame and title in its Layout position with shimmering stand-ins (still under reduced motion), after 150 ms so fast reads never flash. Until MapLibre and the basemap have drawn, the Route map panel shows the route as a plain track with "Loading map…". Source: [Prototype: loading skeletons for lazy sections](https://github.com/pwn233/f1t/issues/28).
- **Downsampling:** min/max-preserving reduction to about 2 points per pixel per file; readout uses full data.

## 10. Stack and toolchain

Source: [Research: stack facts](https://github.com/pwn233/f1t/issues/6), [Grilling: toolchain](https://github.com/pwn233/f1t/issues/15), [Research: FIT decoding](https://github.com/pwn233/f1t/issues/2).

| Area                      | Choice                                                                                                                                                                                                                                                   |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Runtime / package manager | **bun only** (1.5.x); no Node on the dev machine. CI uses `oven-sh/setup-bun`.                                                                                                                                                                           |
| Build                     | Vite 8, `@vitejs/plugin-react` 6, React 19.3                                                                                                                                                                                                             |
| Language / lint / format  | TypeScript 7 (no `baseUrl`; `paths: { "@/*": ["./src/*"] }`), oxlint, oxfmt                                                                                                                                                                              |
| UI                        | shadcn (`"style": "base-nova"`, Base UI primitives, manual install pattern), `@base-ui/react`, Tailwind 4 via `@tailwindcss/vite`, `cn` package; `isolation: isolate` on the app root; use `render` not `asChild`                                        |
| State                     | Zustand; layout and settings persisted to localStorage (keys prefixed `f1t:`); open files in IndexedDB (prefixed `f1t:`)                                                                                                                                 |
| FIT decoding              | `fit-file-parser` pinned exactly (7.2.0, never below 6.2.8), in a Web Worker behind an f1t-owned adapter producing f1t's own columnar activity model; `includeUnmappedMessages: true`; truncated-file header patch                                       |
| Charts                    | uPlot 1.6.x with a thin custom hook; `cursor.sync`; custom touch scrub plugin                                                                                                                                                                            |
| Map                       | MapLibre GL JS 6.x (+ worker URL via Vite `?worker&url`), OpenFreeMap                                                                                                                                                                                    |
| i18n                      | hand-rolled typed EN/TH dictionary + React context                                                                                                                                                                                                       |
| Fonts                     | Fontsource, self-hosted: `@fontsource/ibm-plex-mono` + `@fontsource/ibm-plex-sans-thai`, `latin-*` and `thai-*` subsets, weights 400/500/700                                                                                                             |
| Theme                     | shadcn Vite `ThemeProvider` (light/dark/system) + inline pre-paint script in `index.html`                                                                                                                                                                |
| PWA                       | `vite-plugin-pwa` 2 with `injectManifest`; precache must include `woff2` and the MapLibre worker; manifest `file_handlers` (`.fit`, `application/octet-stream`), `launch_handler`, `share_target` (Chromium only; picker and drag-and-drop stay primary) |
| Routing                   | none (hash routing if ever needed)                                                                                                                                                                                                                       |
| Deploy                    | GitHub Pages via Actions from a `release@v*` tag (see §11), `base: '/f1t/'`; official configure/upload/deploy-pages actions                                                                                                                              |

## 11. Testing and CI

Source: [Grilling: testing strategy and fixtures](https://github.com/pwn233/f1t/issues/20), [Grilling: source of the bundled sample ride](https://github.com/pwn233/f1t/issues/17).

- **Fixture generator** (bun + TS, ported from `genfit.py` on branch `research/fit-decoding`). Fixtures: full ride, run, indoor no-GPS, truncated, bad checksum, not-FIT, course file, compressed timestamps, big-endian with enhanced fields as arrays, developer fields, multisport, and a generated-at-test-time 24 h file. Small fixtures committed; CI checks they match the generator. The owner's real ride is never committed (git-ignored `fixtures/private/`).
- **Sample ride:** generated by the same script. One lap (about 23.5 km) of the Happy and Healthy Bike Lane at Suvarnabhumi, geometry from OpenStreetMap (ODbL, credited), carrying every metric (GPS, HR, power, cadence, temperature, elevation, time-in-zone), 5 km auto-laps. Shipped as a precached static asset.
- **Vitest** unit + component tests (happy-dom + Testing Library), **coverage gate 80% on everything**. Under bun this **requires `pool: 'threads'` and `@vitest/coverage-istanbul`** (the default forks pool crashes; V8 coverage cannot work on bun's JavaScriptCore). Verified by the spike.
- **Playwright smoke** at 390 px and 1280 px: open → panels; compare 2 (crop note, Δ); edit (move via ⋯, resize, Reset + Undo); settings (theme, units); error toast. **axe** on each screen.
- **Screenshot tests:** Landing, Viewer 1 file, Viewer 2 compared, hidden-panels button, Settings sheet × light/dark × phone/desktop = 20 committed baselines; map in track-only mode, self-hosted fonts, fixed clock. Baselines are per-OS (`*-linux.png`): generate and commit them from **Linux CI**, not from the Windows dev machine.
- **CI on every push/PR:** lint, type-check, Vitest + coverage, Playwright smoke + axe + screenshots, first-load size budget. **Deploy to Pages only from a release tag** (see Releases below).
- **Releases (built 2026-12-28):** a release is a git tag `release@v<version>` (first: `release@v0.1.0`), matching `version` in `package.json`. Pushing the tag runs `.github/workflows/release.yml`: version check, every CI check (it calls `ci.yml`), a GitHub Release for the tag, then the Pages deploy of the build that passed the checks. Branch pushes (including `main`) only run checks. Steps and one-time setup in `docs/RELEASE.md`. Nothing is tagged or deployed until the owner says so.
- **Manual release checklist:** iOS Safari (.fit picker), Android Chrome, installed PWA offline, desktop Chrome/Edge "Open with f1t", quick screen-reader pass.

## 12. Out of scope (v1)

Any server, accounts or cloud sync · uploading or syncing to Strava, Garmin Connect, etc. · editing, writing or exporting FIT files · non-activity FIT files (workouts, courses, settings, monitoring) · offline "save map area".

## 13. Suggested build order

1. **Spike: done 2026-12-28** on branch `spike/bun-toolchain`. bun 1.5 only, no Node, passes locally (Windows) and in GitHub Actions (Linux): TS 7 build, oxlint, oxfmt, Vitest (threads + istanbul) with coverage, react-grid-layout 3.1 in StrictMode, Playwright smoke at phone + desktop with axe, screenshot test. The Node fallback is not needed. Notes: pushing workflow files needs SSH (the `gh` HTTPS token lacks `workflow` scope); repo-local git identity is set; react-grid-layout already brings first-load JS to about 96 KB gzip, so lazy-load it with edit mode / the grid.
2. App shell: shadcn base-nova manual install, Paper tokens, fonts, theme pre-paint, i18n, Settings sheet, PWA + Pages deploy with CI gates.
3. **Done 2026-12-28:** fixture generator + decoder adapter in a Worker + activity model + unit tests. `src/fit/testing/` writes the 11 committed fixtures (`bun run fixtures`; a unit test fails if they drift) plus the 24 h file at test time. `src/fit/decode.ts` turns `fit-file-parser` output into `src/fit/model.ts` (one Activity per Session, Float64Array columns transferred out of the Worker, device Stats with computed fallbacks, timer pauses, laps, time in zone, Raw message counts including `unknown_<num>`). Verified in Chromium: the Worker is its own chunk, so first-load JS stays at about 108 KB. Not done yet: merging `hr` messages into records, computing grade when a file has none.
4. **Done 2026-12-28:** Landing + File card + IndexedDB restore + toasts and row ⚠ states, plus the multisport session picker. Open files live in `src/store/files.ts` (max 4, same sport, duplicates, Primary file, Show/Hide, stable colour slots, Remove with Undo) backed by `src/files/storage.ts` (IndexedDB `f1t:files`). Decisions made while building: (a) a file whose sport is `generic` (e.g. a truncated file with no session or lap sport) counts as unknown and matches any sport; (b) "Last opened · Reopen" on Landing holds the last non-empty set after every file is removed; a reload with files open restores them straight into the Viewer; (c) the Viewer chunk (File card, menus, picker: about 30 KB gzip) is lazy-loaded, so first-load JS is about 121 KB.
5. **Done 2026-12-28:** panels in the default Layout per breakpoint (`src/panels/layout.ts`, CSS grid until step 8): Summary (device Stats, "≈" for computed, one column per file in compare), seven uPlot charts in a lazy chunk (shared cursor, header readout per file, ←/→ / Home / End scrubbing as an ARIA slider, touch scrub, lap lines, smoothing, units, pace by sport, steps per minute for running cadence), Placeholders, Zones (when `time_in_zone` exists), Details (Laps, Device, Raw messages) and the global Distance | Time toggle (persisted as `xAxis`). Colours and dash patterns per file are in already. Not yet: extra field charts (they start in edit mode's Hidden list, step 8) and the Route map (placeholder until step 7).
6. **Done 2026-12-28:** compare. The Baseline's length sets every chart's x-range (0 to its last x by Distance or Moving time); longer files are Cropped, with a note in each chart that has their data ("B cropped: 6.29 km beyond the primary file not shown", or "beyond file B" when the primary is hidden); differences under 0.5% don't count. Summary shows Δ against the Baseline under each compared value, in the row's unit. Colours and dash patterns per file came with step 5.
7. **Done 2026-12-28:** route map. MapLibre GL JS 6.22.0 (pinned; 6.23.x was under two weeks old) in a lazy chunk that loads when the panel scrolls into view; worker via `?worker&url`; chunk, worker and CSS are precached. OpenFreeMap `liberty` / `dark` style fetched by the app; if that fails (offline, blocked) the tracks draw on a blank background with "Map background unavailable offline". The service worker keeps a bounded runtime cache (styles stale-while-revalidate, 20 entries; tiles, sprites, glyphs cache-first, 1,500 entries, 14 days). Cased tracks per file with dash patterns, start/finish markers (toggle), cursor marker per track; two-way sync through a small cursor bus (`src/panels/cursor.ts`); zoom, fit, markers and full-screen controls; desktop in place with Ctrl/⌘ + wheel; touch preview opens a full-height drawer with a scrub strip (metric, distance, Moving time, value per file). No WebGL2: SVG tracks with the spec's note. Playwright never reaches OpenFreeMap (`e2e/test.ts` blocks it; map tests serve a local style).
8. **Done 2026-12-28:** panel editing. react-grid-layout 3.1 `Responsive` replaces the CSS grid (in the lazy Viewer chunk; first-load JS about 124 KB). One saved Layout per breakpoint plus hidden panels and added extra field charts in `f1t:layout` (`src/store/layout.ts`); a saved Layout keeps only panels that exist and appends new ones at default size. Edit / Done in the top bar; ⠿ handle to move, always-visible three-line grip (44 px) to resize, size shown while editing; panel ⋯ menu (Move earlier / later, Size S / M / L, Hide; dropdown on desktop, drawer on touch); desktop toolbar (hint, Hidden (n), Reset) and touch bottom dock (Reset, Hidden (n), Done); Esc leaves; Reset (also in Settings) restores every width with an Undo toast. Default positions use a dense packer so reading order follows the default order; extra field charts start in the Hidden list and join just above Details.
9. **Done 2026-12-28:** sample ride, accessibility pass, performance budget, screenshot baselines, release checklist. The sample (`public/sample-ride.fit`, precached) is generated along the real Sky Lane purple loop (OpenStreetMap ways 855219875, 1234754541, 1234754544, 1234754545; 23.54 km; ODbL, credited in the File card and Settings › About) with every metric, 5 km auto-laps and time in zone; "Try a sample ride" opens it labelled "Sample · Sky Lane · 23.5 km". PWA manifest gains `file_handlers` (Open with f1t), `launch_handler` and a `share_target` (the service worker hands shared files to the page). Performance: on Landing's idle time the app preloads the Viewer chunk (now including the charts) and warms the decoder Worker with the sample; the Viewer renders directly once loaded, and the map waits for the first chart. React's ~300 ms Suspense reveal throttle was the main cost: a 2-hour ride's panels now draw in about 0.1 s on the CI desktop (was about 0.7 s); asserted under 0.5 s. 20 screenshot baselines (5 screens × light/dark × phone/desktop, map track-only, fixed clock); keyboard-only reach-and-scrub test with focus ring check; manual checklist in `docs/RELEASE.md`.

## 14. Open items for the build

- **Thai dates:** `Intl.DateTimeFormat('th-TH')` defaults to the Buddhist calendar. Friendly labels omit the year, but anywhere a year appears, decide Gregorian (`th-TH-u-ca-gregory`) vs Buddhist with the owner.
- **`.fit` MIME type:** none is standardised; verify `application/octet-stream` + `.fit` for file handling on real devices.
- **iOS picker:** verify iOS Safari doesn't grey out `.fit` files with `accept=".fit"`; fall back to no `accept` filter if it does.

## 15. Prototypes and research (primary sources, never merged)

- Research branches: `research/fit-decoding`, `research/panel-grid`, `research/navigation`, `research/open-files-bar`, `research/stack`, `research/charts-maps` (each holds `docs/research/<name>.md`).
- Prototype branches: `prototype/wireframes`, `prototype/panel-editing` (runnable: `bun install && bunx vite --host`), `prototype/visual-design`.
