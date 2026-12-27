# Research: draggable, resizable panel grid with touch, and its interaction pattern

Resolves pwn233/f1t#3. Researched 2026-12-27. Every version, date and size below was read from the npm registry, GitHub API, jsDelivr file listing or the vendor's own docs on that day. Numbers marked "estimate" are mine and not measured in a real build.

## Recommendation

**Library: `react-grid-layout` (RGL) v3.1.x**, using `ResponsiveGridLayout` with one stored layout per breakpoint, pinned to an exact version.

**Interaction pattern: explicit Edit mode on every device, with a drag handle (not whole-panel drag) and a visible bottom-right resize grip. Add a non-drag path for everything.**

Concretely:

1. **View mode is the default and the grid is inert.** Set `dragConfig.enabled = false` and `resizeConfig.enabled = false`. Phone users can then scroll the page, pan the Route map and scrub charts with no gesture conflict. RGL has no long-press option, and its drag code calls `preventDefault()` on `touchstart`, which blocks scrolling (see the touch section). Edit mode is how you avoid that, and it is what the RGL community itself ended up doing.
2. **An "Edit layout" button in the header enters Edit mode; "Done" leaves it.** Optionally also enter Edit mode on a long-press of any panel (the iOS and Android shortcut). Treat that as a later nicety, not a requirement.
3. **In Edit mode, drag only from a dedicated handle** (`dragConfig.handle`, for example a grip in the panel title bar, at least 44 px tall). Touching anywhere else on a panel still scrolls the page, because react-draggable returns early for non-handle touches before it calls `preventDefault()`. Dim the panel content and set `pointer-events: none` on it so the map and charts cannot steal gestures.
4. **Resize grip: bottom-right (`se`) only**, drawn as a visible corner grip. RGL's default handle is 20x20 px (react-resizable `styles.css`), which is below the 24x24 px WCAG 2.5.8 minimum. Override it to a visible 24 px glyph with a 44 px hit area.
5. **Every drag/resize also has a single-tap alternative** (WCAG 2.2 SC 2.5.7, Level AA): a per-panel "..." menu in Edit mode with Move earlier / Move later, Size presets (for example Small 1x1, Wide 2x2, Tall 1x4, Large 2x4, matching the allowed sizes) and Hide. iOS does this for sizes ("choose a widget size"). It also covers keyboard users, because RGL 3.1 adds keyboard resize but **no keyboard move**.
6. **Hidden panels live in a "Hidden" tray/sheet shown in Edit mode** with an Add (show) button each. Hide = remove the item from the layout and keep it in the stored list; Show = re-insert at the first free slot.
7. **Per-breakpoint layouts**: store `{ phone, tablet, desktop, wide }` layouts in localStorage; reset-to-default button in Edit mode.

Why not gridstack: it is the only candidate with a built-in touch long-press, but it owns the DOM imperatively, offers no keyboard move/resize that I could find, hard-codes the 300 ms delay (an open request to make it configurable, 3490), and re-derives layouts per column count rather than storing one per breakpoint. Why not dnd-kit: it has the best touch/keyboard primitives but no grid, no resize, and no collision or compaction engine, so f1t would be writing a grid engine. See the comparison.

### Caveats to carry onto the map

- **RGL 3.x is very new.** 3.0.0 shipped 2026-12-16 and 3.1.0 on 2026-12-17 (npm `time`), together with react-draggable 5.0.0 and react-resizable 5.0.0 (both 2026-12-15/16). Keyboard resize exists only in 3.1.0. The maintainer shipped 2.2.4 (Jul 29), 2.3.0 (Oct 5), 2.4.0 (Dec 1), 3.0.0, 3.1.0, so the API has moved a lot in five months. Pin an exact version; the 2.4.0 line is the fallback if 3.x misbehaves.
- **RGL's own tests run on React 18.3.1** (`devDependencies`), its README compatibility table says "React 18+", and peer deps are `>=16.3.0`. React latest today is **19.3.1**. react-draggable 5 requires a `nodeRef` on React 19, and RGL's GridItem passes one (`nodeRef={elementRef}`), so it should work, but nobody has stated React 19 support explicitly. **A spike on React 19.3 with StrictMode is the first implementation task.**
- Bundle size is an estimate (see comparison). Measure with the real Vite build.

## Comparison

| | react-grid-layout 3.1.0 | gridstack 14.1.1 | dnd-kit (`@dnd-kit/react` 0.5.4, legacy `core` 6.3.1 + `sortable` 10.0.0) | react-rnd 10.5.6 |
|---|---|---|---|---|
| What it is | React grid with drag + resize + compaction + responsive layouts | Framework-agnostic dashboard grid (own DOM manipulation), React wrapper shipped inside the package | Drag-and-drop primitives and sortable lists | Free-position draggable + resizable box |
| Maintenance | Last push 2026-12-23, 22.5k stars, 4 open issues (GitHub API) | Last push 2026-12-26, 9.3k stars, 29 open issues | New line: v0.5.4 on 2026-12-12, still pre-1.0 (a `0.6.0-beta` is on the `beta` tag). Legacy `core`/`sortable`: last published Dec 2024. 18.1k stars, 184 open issues | Published 2026-12-06 |
| React latest | Peer `>=16.3.0`; README "React 18+"; CI on React 18.3.1; uses `nodeRef` (React 19 ok in principle, not stated) | React wrapper is part of the package (`gridstack/dist/react`); no React peer dep, since it is portal-based | `@dnd-kit/react` peers `^18 \|\| ^19`; legacy `core` peers `>=16.8.0` | peer `>=16.14.0` |
| Size | Estimate 25-35 kB gzip after minify: the published ESM is unminified, 168 kB raw / about 39 kB gzip for its three chunks, plus react-draggable 28.6 kB min (7.2 kB gzip) and react-resizable (about 2 kB gzip). CSS about 3 kB raw | `gridstack-all.js` 99 kB min / **27 kB gzip**, CSS 6 kB min / 1.5 kB gzip, plus React wrapper (about 24 kB raw unminified) | `@dnd-kit/react` unpacked 245 kB (plus dom/abstract/state packages); gzip not measured | not measured (210 kB unpacked); deps `re-resizable` |
| Touch | Drag via react-draggable: `preventDefault()` on `touchstart` unless `dragConfig.allowMobileScroll`. **No long-press / delay option**; only a 3 px distance threshold. 3.0 and 5.0 fixed `touchcancel` stuck drags | Native touch events. **Built-in 300 ms long-press** (hard-coded `touchDragDelay`, 10 px move tolerance) before drag *and resize*, since 13.3.0. Not configurable yet (#3490, open; maintainer open to it on 2026-12-21) | PointerSensor: touch default **250 ms delay, 5 px tolerance** "to prevent accidental drags when scrolling"; fully configurable via `activationConstraints` | Props mention touch events; README has no touch section |
| Keyboard | **Resize**: handles are `tabIndex=0`, `role="slider"`, arrows resize 1 cell, Shift+arrow 5 cells (3.1.0 only). **No keyboard move** | None found in README, changelog or issue search. A recent change (doc/CHANGES.md) makes DOM order match visual order, for tab order | KeyboardSensor (Space/Enter to pick up, arrows 10 px default, Shift x5, Esc cancel), registered by default | None |
| Per-breakpoint layouts | **Yes, first-class**: `layouts={{lg,md,sm,xs,xxs}}`, configurable `breakpoints`/`cols`, `onLayoutChange(layout, allLayouts)`; breakpoints are by container width | Single layout; on column change it re-lays-out by algorithm (`moveScale`, `list`, `compact`, custom function) via `columnOpts.breakpoints`. No stored independent layout per breakpoint in the API I read | None (you build it) | None |
| Resize with snap | **Yes**: grid-cell resize, `minW/maxW/minH/maxH` per item, handles configurable (default `se`), `handleComponent` for a custom grip | **Yes**: `resizable: {handles: 'se'}`, `alwaysShowResizeHandle: 'mobile'` default | **No** resize feature | Pixel-grid snap (`resizeGrid`, `dragGrid`) but no collision or auto-layout |
| Reflow / collisions | Built-in compactors (vertical default, horizontal, none) | Built-in engine | None | None |
| Fit for f1t | Best match | Viable, but imperative DOM + weaker responsive model | Would need a custom grid engine | Not a grid |

### react-grid-layout evidence

- **Version and dates**: `latest` is 3.1.0, published 2026-12-17; `legacy` tag is 1.5.4. Sources: https://registry.npmjs.org/react-grid-layout and https://github.com/react-grid-layout/react-grid-layout/blob/master/CHANGELOG.md
- **Deps**: `react-draggable ^5.0.0`, `react-resizable ^5.0.0`, peers `react >=16.3.0`, `react-dom >=16.3.0` (npm registry). README compat table: ">= 2.0.0 React 18+, TypeScript"; ships its own types. Source: https://github.com/react-grid-layout/react-grid-layout/blob/master/README.md
- **Per-breakpoint layouts**: README documents "Separate layouts per responsive breakpoint", default breakpoints `{lg:1200, md:996, sm:768, xs:480, xxs:0}` and cols `{lg:12, md:10, sm:6, xs:4, xxs:2}`, both overridable, plus `useResponsiveLayout` / `useContainerWidth` hooks (README sections "Responsive" and "Hooks API").
- **Resize handles**: `ResizeConfig.handles` default `['se']`, `handleComponent` for a custom grip (README "ResizeConfig"). Default handle CSS is 20x20 px: https://github.com/react-grid-layout/react-resizable/blob/master/css/styles.css
- **Touch drag, the key finding**: `DraggableCore.handleDragStart` has `if (e.type === 'touchstart' && !this.props.allowMobileScroll) e.preventDefault();` and runs *after* the `handle`/`cancel` early return, so a handle-restricted drag only blocks scrolling for touches that start on the handle. The type docs for `DragConfig.allowMobileScroll` say react-draggable "calls preventDefault() on touchstart unless this is set, which suppresses child onClick and touch scroll". Sources: https://github.com/react-grid-layout/react-draggable/blob/master/lib/DraggableCore.tsx and https://github.com/react-grid-layout/react-grid-layout/blob/master/src/core/types.ts (`allowMobileScroll` is in `DragConfig` types but not in the README's `DragConfig` listing).
- **No long-press**: README `DragConfig` has only `threshold` (pixels, default 3). The 2016 issue "Scroll vs Drag on touch devices" (https://github.com/react-grid-layout/react-grid-layout/issues/314) asked for long-press, was closed as stale, and its last comment (2024-01-29) says: "I ended up implementing an edit mode for the grid so that scroll would work as expected in read only mode."
- **Touch fixes in 3.0.0**: "Follow the active finger across drag threshold, scaled positioning, and edge auto-scroll; stop auto-scroll on document `touchcancel`" (CHANGELOG 3.0.0). react-draggable 5.0.0: "Clean up listeners ... on `touchcancel`; ignore unrelated finger moves/releases in multitouch" (https://github.com/react-grid-layout/react-draggable/blob/master/CHANGELOG.md).
- **Keyboard**: CHANGELOG 3.1.0: "Resize handles are keyboard-focusable (`tabIndex={0}`) with `role="slider"`, `aria-label`, and `aria-valuetext`. Arrow keys resize by 1 grid cell (`Shift` + Arrow for 5 cells) while enforcing collisions, constraints, and bounds." I found no keyboard drag/move in README, changelog or `GridItem.tsx`.
- **Other useful features**: `static: true` items, per-item min/max sizes, edge auto-scroll while dragging, placeholder `aria-*` props (`placeholderProps`), `enableUserSelectHack` (set false and use `user-select: none` for perf).
- **Size**: unminified ESM chunks from jsDelivr (`react-grid-layout@3.1.0/dist`): `chunk-MKSMXGAI.mjs` 115 kB, `chunk-UACNJJSA.mjs` 29 kB, `chunk-UV44HGRF.mjs` 24 kB. I gzipped them locally (about 25 + 8 + 6 kB). Real tree-shaken and minified size is unmeasured, so treat 25-35 kB gzip with the two sub-packages as an estimate. `react-draggable@5.0.0/build/web/react-draggable.min.js` is 28.7 kB (7.2 kB gzip); `react-resizable` ResizableBox about 6.8 kB raw (2.1 kB gzip).

### gridstack evidence

- **Version and size**: 14.1.1, 2026-11-17, zero dependencies. `dist/gridstack-all.js` 99,019 bytes minified, **27 kB gzip** (measured), `gridstack.min.css` 6,138 bytes. Sources: npm registry; https://cdn.jsdelivr.net/npm/gridstack@14.1.1/dist/ and https://data.jsdelivr.com/v1/packages/npm/gridstack@14.1.1?structure=flat
- **React**: wrapper ships in the package as `gridstack/dist/react`; docs at https://github.com/gridstack/gridstack.js/blob/master/react/README.md. It was "re-did" in a recent release (doc/CHANGES.md: "react wrapper: re-did to follow the Angular pattern"). A real bug fixed on 2026-11-10: "GridStackItem unmounts React portal when change event fires during drag/collision" (#3459, closed). The wrapper renders item content in portals into DOM that gridstack creates and moves around.
- **Touch**: README "Touch devices support": "gridstack v6+ now support mobile out of the box". Source `src/dd-touch.ts`: `touchDragDelay = 300` ms, `touchDelayMoveThreshold = 10` px, "lets a quick swipe scroll the page normally instead of always moving the widget". Issue #3490 (open, 2026-12-16): "Since 13.3.0 (#2781), on touch devices you have to hold for 300 ms before a drag or a resize starts", asking for a configurable `touchDelay`; the maintainer replied 2026-12-21 that making it configurable "might be nice". Issue #2781 (closed) is where the delay came from, and the maintainer's first response (2024-09-10) was: "you should have an explicit edit mode in real apps to make any changes to grid which should be static otherwise."
- **Responsive**: `columnOpts` takes `breakpoints: [{w, c, layout?}]` and a global `layout` mode used when column count changes (`src/types.ts`, `Responsive` interface). That is one layout re-flowed algorithmically; I found no stored-layout-per-breakpoint API.
- **Keyboard**: nothing in README, CHANGES or an issue search for "keyboard" (results were unrelated).
- **Resize handle**: `resizable: { handles: 'se' }`, and `alwaysShowResizeHandle: 'mobile'` is the default (shown always on touch devices, hover-only on desktop).

### dnd-kit evidence

- **Two lines**: legacy `@dnd-kit/core` 6.3.1 (2024-12-05) and `@dnd-kit/sortable` 10.0.0 (2024-12-04); new `@dnd-kit/react` 0.5.4 (2026-12-12, peers React 18 or 19, plus `@dnd-kit/dom`, `state`, `abstract`), with a 0.6.0 beta published 2026-12-18. The site marks "Latest" and "Legacy" docs separately (https://dndkit.com/). Releases list: https://github.com/clauderic/dnd-kit/releases
- **Sensors**: "PointerSensor (mouse, touch, pen) and KeyboardSensor are both registered automatically"; touch example uses a 250 ms delay with 5 px tolerance, "Longer delay for touch to avoid hijacking scroll gestures" (https://dndkit.com/react/guides/sensors). Pointer sensor page: touch default "250ms delay with 5px tolerance"; "The drag operation activates when any constraint is satisfied" (https://dndkit.com/extend/sensors/pointer-sensor). Keyboard: Space/Enter start, arrows move 10 px default, Shift x5, Esc cancels (https://dndkit.com/extend/sensors/keyboard-sensor).
- **Gap**: dnd-kit lists "lists, grids, multiple containers, nested contexts, variable sized items" as sortable use cases (repo README) but has no resize and no 2D cell-placement or compaction model. Building "1x2 / 2x4 snapping panels that reflow" means writing the grid engine yourself, which is exactly what RGL is.
- **Open bugs**: e.g. `@dnd-kit/core 6.3.1: useDroppableMeasuring drops droppable ids...` (#2148, open, 2026-10-09).

### Others checked

- **react-rnd** 10.5.6: `dragGrid`/`resizeGrid` snap increments exist, but the README has no collision detection or auto-layout. Items would overlap. Not a grid layout. (https://github.com/bokuweb/react-rnd)
- **Atlassian Pragmatic drag and drop** 4.0.2: built on native HTML drag and drop, no resize, and its own accessibility guideline says "The core package does not enable accessible controls automatically" and recommends buttons and menus over arrow-key dragging (https://atlassian.design/components/pragmatic-drag-and-drop/accessibility-guidelines). Not a grid.
- **Muuri** 0.9.5: last published 2021-07-09 (npm), so stale, and it is vanilla JS.
- **react-mosaic-component** 7.3.0: binary-split tiling window manager, not a cell grid; it drags via react-dnd.

## How products handle this (UX survey)

| Product | Entry to editing | Move | Resize | Resize signal | Source |
|---|---|---|---|---|---|
| iPhone Home Screen widgets | Explicit mode: touch and hold background until apps jiggle; "Edit"; "Done" to finish | Drag in jiggle mode | **Not free**: touch and hold the widget, "choose a widget size" from a menu | Menu of size presets | https://support.apple.com/guide/iphone/add-edit-and-remove-widgets-iphb8f1bf206/ios , https://support.apple.com/guide/iphone/customize-apps-and-widgets-on-the-home-screen-iph385473442/ios |
| Android home screen widgets | Long-press, then **release** puts a resizable widget into resize mode; tap outside to finish | Long-press and drag | Drag handles or corners, "within the constraints of the home screen placement grid" | "An outline with dots shows on its sides" if resizable | https://developer.android.com/develop/ui/views/appwidgets/overview , https://support.google.com/android/answer/15154881 |
| Grafana | Explicit: dashboard mode "Editing" (or Edit), then Save | Drag the panel by its title | Drag the **lower-right corner**, only in a Custom layout; Auto grid layout refuses manual resize and offers to switch | Corner handle; dialog explains when auto layout blocks it | https://grafana.com/docs/grafana/latest/visualizations/dashboards/build-dashboards/create-dashboard/ |
| Notion (desktop) | Always live, hover-revealed | Hover a block, drag the six-dot handle in the left margin; blue guides show the drop target | Hover the shared column edge or a media block edge and drag the guide | Hover-only guides. **Mobile has no hover and no columns**, so layouts collapse to one column on phones | https://www.notion.com/help/columns-headings-and-dividers , https://www.notion.com/help/notion-for-mobile |
| Apple Health Summary | Explicit: "Edit" next to Pinned, "Done" to finish | Drag the Reorder button (a handle), not the row | None; panels are fixed size | Explicit reorder glyph per row | https://support.apple.com/guide/iphone/view-your-health-data-iphe3d379c32/ios |
| gridstack maintainer (library guidance) | "you should have an explicit edit mode in real apps" | n/a | n/a | n/a | https://github.com/gridstack/gridstack.js/issues/2781 |

Not verified: I could not find Garmin Connect documentation for dashboard-card editing (support.garmin.com search returned only device-widget lists where you "Hold the three stacked lines and drag"), and Linear's dashboard docs (https://linear.app/docs/dashboards) say nothing about moving or resizing widgets. Treat both as unknown, and do not cite them in design arguments.

### What the survey says

- Every product that runs on a **touch-first, scrolling** surface (iOS, Android, Apple Health) uses an **explicit mode** or a **long-press that enters a mode**, and none lets a one-finger swipe on content move a widget. Desktop-first tools (Grafana, Notion) differ: Grafana still gates layout changes behind an Edit mode; Notion's always-live approach depends on hover, which phones do not have, and Notion drops columns on mobile entirely.
- **Resizing signals** are consistent: a visible handle on the selected item, either a bottom-right corner (Grafana) or edge dots and an outline (Android), shown only in the editing state. iOS sidesteps free resize with presets. The decided "visible grip in the bottom-right corner" matches Grafana and Android.
- **Handles for movement** (Apple Health's Reorder button, Notion's six dots, Grafana's title bar) are common, and they are what keeps the rest of the item usable for scrolling and tapping.

## Why this fits touch-first use (rationale)

1. **Scroll conflict is the real phone problem.** The page scrolls vertically on a phone, and one finger on a panel must mean scroll. RGL cannot disambiguate by time; gridstack can only at a fixed 300 ms; both cause the same bug reports (RGL #314, gridstack #2781), and both maintainers or users landed on "use an Edit mode". Making the grid inert in view mode removes the problem rather than tuning around it.
2. **f1t's panels are themselves gesture surfaces**: Route map (pan/pinch) and charts (scrub). Whole-panel drag in always-live mode would collide with them even on tablets with no scrolling. A handle plus Edit mode leaves their gestures untouched.
3. **Discoverability**: a header "Edit layout" button is findable; a hidden long-press is not (iOS users learn it from the OS; web users do not). The visible bottom-right grip appears in Edit mode, which is when users expect it (Grafana, Android).
4. **Accessibility**: WCAG 2.2 SC 2.5.7 (AA): "All functionality that uses a dragging movement for operation can be achieved by a single pointer without dragging" (https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html). SC 2.5.8 (AA): targets at least 24 by 24 CSS px (https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html). Edit mode is the natural place to put the menu and size presets that satisfy both, and it also gives keyboard users move controls that RGL lacks.
5. **Don't use `touch-action: none` on whole panels.** Per MDN, `touch-action: none` disables browser panning and zooming for the element and "may inhibit operating a browser's zooming capabilities" (https://developer.mozilla.org/en-US/docs/Web/CSS/touch-action). Put it only on the drag handle and resize grip. (react-draggable calls `preventDefault()` on `touchstart` for those anyway.)

## Open questions this raises for the map

- **Column counts per breakpoint.** RGL breakpoints are *container width*, not viewport. The decided desktop grid is 4 columns; phone is likely 2 columns (so a "1x?" panel is about 180 px wide on a 390 px phone), tablet 4, wide desktop possibly 6. That needs a design decision before layout defaults are written, and panel min/max sizes (`minW/minH`) per breakpoint.
- **Phone layout may deserve a simpler rule**: reorder + hide + height presets only, no free resize, because a 2-column grid on a phone gives little to resize into. Worth deciding whether Edit mode on phone exposes the same grip.
- **Default layout and "reset"**: how defaults are computed per breakpoint, and whether switching breakpoint (rotate, resize window) keeps independent user layouts. RGL stores them per breakpoint, so a user who edits on desktop gets an unedited phone layout.
- **Persistence key**: layouts saved to localStorage per breakpoint; schema versioning is needed since panels are added over time (one chart per metric, so the set depends on the file).
- **Hit-testing of the Route map in Edit mode** (pointer-events off), and whether hidden panels' data work stops (cost) when hidden.

## Spike checklist (first implementation ticket)

1. `react-grid-layout@3.1.x` + React 19.3.1 + StrictMode: drag by handle, resize by grip, no console warnings.
2. Real iPhone Safari and Android Chrome: scroll page with a finger on panel bodies in Edit mode; drag handle; resize grip; edge auto-scroll while dragging near the top/bottom; `touchcancel` recovery (lock screen, incoming call).
3. Keyboard: Tab to the resize grip, arrows resize; confirm the move-earlier/later buttons work; screen-reader label for the `slider` role and the "w by h" `aria-valuetext`.
4. Measure the Vite production bundle (gzip) with RGL, react-draggable and react-resizable vs the estimate above.
5. Confirm per-breakpoint layouts survive `onLayoutChange` round-trips (RGL changelog 2.4.0 says an item saved outside the current `cols` is moved inside on load).
