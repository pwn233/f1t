# Responsive navigation pattern for f1t

Ticket: pwn233/f1t#4. Researched 2026-12-27.

## Recommendation

**Use one persistent top app bar at every breakpoint. Do not build a bottom tab bar, icon rail, sidebar or drawer.** Treat Landing and Viewer as one destination.

f1t has two real destinations (Viewer, with Landing as its empty state, and Settings). Every standard navigation component is designed for more than that, so the lightest pattern that stays visible is a top bar with icon buttons.

| Breakpoint (CSS px, Tailwind defaults) | Top app bar | Open-files bar | Edit mode |
|---|---|---|---|
| **Mobile**, under 640 | Wordmark on the left. Trailing: `Edit` (text, becomes `Done`) and a Settings gear. Icon-only except Edit/Done. | Own row under the app bar, one-line horizontal scroll of file chips. | Docked toolbar at the bottom (thumb zone) with panel actions and `Done`, padded by `env(safe-area-inset-bottom)`. |
| **Tablet**, 640 to 1023 | Same structure. Buttons gain labels (icon beside text). | Same row, more chips visible. | Same bottom docked toolbar (touch-first, two-handed). |
| **Desktop**, 1024 to 1535 | Same. Contents aligned to the grid's max-width container. | Becomes a tab-style strip with full filenames and close buttons. | Edit actions inline in the top bar; no bottom toolbar. |
| **Wide desktop**, 1536 and up | Unchanged. Do not stretch chrome edge to edge; cap it at the grid's max-width. | Unchanged. | Unchanged. Extra width goes to more grid columns, not new navigation. |

Supporting decisions:

1. **Landing = Viewer with an empty state.** The drop zone fills the Viewer's panel area when no file is open. The top bar (and so Settings) is present on the empty state. Apple's rule is not to disable or hide a tab for an empty section but to explain why it is empty.
2. **Settings is a route, not a modal.** It opens as a full page on mobile and a centered column on larger screens. It needs a visible back/close control in the app bar (the app bar swaps its left slot to a back arrow), because standalone PWAs have no browser back button.
3. **Edit toggle lives in the top app bar's trailing edge, as text ("Edit" / "Done").** HIG says to prefer symbols except for actions such as edit that symbols represent poorly, and to put the single primary action such as Done on the trailing side. On phones, the contextual edit toolbar appears at the bottom only while editing.
4. **Build the nav from a destinations array** (as `NavigationSuiteScaffold` does), so the pattern can swap if destinations grow. **Revisit trigger:** if f1t ever has 3 or more top-level destinations (for example a file library or a compare view), switch to the Material adaptive default: bottom bar on compact, rail on medium and up, optional drawer at 1200 and up. shadcn's `Sidebar` (`collapsible="icon"`, Sheet on mobile) covers that case.
5. **Safe areas:** set `viewport-fit=cover`; top bar gets `padding-top: env(safe-area-inset-top)`, the bottom toolbar `env(safe-area-inset-bottom)`, and both bars use `env(safe-area-inset-left/right)` for landscape notches.
6. **Targets:** make top-bar buttons 44 by 44 CSS px (the WCAG enhanced target; the AA floor is 24).

Items marked (inference) below are my reasoning from the sources, not statements the sources make.

## Evidence

### 1. Bottom tab bar is the wrong fit for two destinations

- Material's navigation bar "can have three to five destinations" ([MDC-Android, BottomNavigation](https://raw.githubusercontent.com/material-components/material-components-android/master/docs/components/BottomNavigation.md)). f1t has two, so a bar is below the minimum.
- Apple: "it's generally easier to navigate among fewer tabs", and a tab bar is for "different sections of an app", not actions ([HIG, Tab bars](https://developer.apple.com/design/human-interface-guidelines/tab-bars)). Edit is an action, so it cannot be a tab.
- NN/g: with four or fewer top-level links on mobile, show them as visible links ([NN/g, Hamburger menus and hidden navigation](https://www.nngroup.com/articles/hamburger-menus/)). Two icon buttons in the app bar meet that.
- (inference) A dashboard of charts wants vertical space. Material shows the bottom bar whenever width or height is compact ([Android, adaptive navigation](https://developer.android.com/develop/ui/compose/layouts/adaptive/build-adaptive-navigation)), which includes landscape phones (height under 480dp per [window size classes](https://developer.android.com/develop/ui/compose/layouts/adaptive/use-window-size-classes)), where a fixed bottom bar takes a large share of the screen.
- (inference) Settings (theme, units, language, version) is visited rarely, so it does not earn permanent bottom real estate.

### 2. Rail, sidebar, drawer need more destinations than f1t has

- Material's default: navigation bar when width or height is compact, rail "for everything else"; expanded windows suit a rail because controls are "easier to reach while holding the left and right sides of the device" ([Android, adaptive navigation](https://developer.android.com/develop/ui/compose/layouts/adaptive/build-adaptive-navigation)).
- A collapsed rail shows "three to no more than seven" destinations ([MDC-Android, NavigationRail](https://raw.githubusercontent.com/material-components/material-components-android/master/docs/components/NavigationRail.md)). With two, a rail would be a mostly empty column that takes width from a grid that wants width (inference).
- Apple: "A sidebar requires a large amount of vertical and horizontal space. When space is limited ... a more compact control such as a tab bar may provide a better navigation experience", and "Consider using a tab bar first" ([HIG, Sidebars](https://developer.apple.com/design/human-interface-guidelines/sidebars)).
- Apple's "Don't change your app's functionality based on the space it occupies", but you may change how much is visible, for example tab bar to sidebar ([HIG, Layout](https://developer.apple.com/design/human-interface-guidelines/layout)). f1t's top bar keeps the same functions at every size and only adds labels.
- Counterpoint: NN/g says that in applications primary navigation belongs on the left side of the screen ([NN/g, Menu design](https://www.nngroup.com/articles/menu-design/)). That advice assumes a real list of destinations. It is the main argument for the revisit trigger in decision 4.
- Hidden navigation (hamburger) is out: NN/g measured over 20% lower discoverability and, on mobile, 15% longer tasks versus a combination of visible and hidden nav; on desktop at least 39% longer. It advises: "Do not use hidden navigation (such as hamburger icons) in desktop user interfaces" ([NN/g, Hamburger menus](https://www.nngroup.com/articles/hamburger-menus/)). The study was run in 2016 with 179 participants, so it is dated, but it agrees with current platform guidance.

### 3. Landing and Viewer are one destination

- HIG: "Don't disable or hide tab bar buttons, even when their content is unavailable ... If a section is empty, explain why its content is unavailable" ([HIG, Tab bars](https://developer.apple.com/design/human-interface-guidelines/tab-bars)). A Viewer with nothing open is exactly that case.
- (inference) The drop zone doubles as the add-file target afterwards: a whole-window drop target on desktop, an "open file" button on touch devices where dragging a file in is not available.

### 4. Where thumbs reach on phones

- Hoober (1,333 observations): 49% one-handed, 36% cradled, 15% two-handed. The author warns against putting "low-priority or dangerous functions" in the hard-to-reach upper left, and says users switch grips; a later comment tells readers to ignore his reach drawings and points to newer studies showing people touch the screen centre most ([UXmatters, 2013](https://www.uxmatters.com/mt/archives/2013/02/how-do-users-really-hold-mobile-devices.php)). Reach varies, so no critical control may depend on one grip, and this study is old and not a mandate for bottom placement.
- Apple: "it tends to be easier and more comfortable for people to reach a control when it's located in the middle or bottom area of the display" ([HIG, Designing for iOS](https://developer.apple.com/design/human-interface-guidelines/designing-for-ios)).
- Result: infrequent controls (Settings) are fine at the top. The high-frequency edit actions (add panel, reorder, done) go to a bottom docked toolbar while editing. HIG supports contextual toolbar controls for a modal state, and restoring the standard controls on exit ([HIG, Toolbars](https://developer.apple.com/design/human-interface-guidelines/toolbars)). Material's bottom app bar "Typically includes core navigation items. May also provide access to other key actions" ([Android, App bars](https://developer.android.com/develop/ui/compose/components/app-bars)).
- On windowed desktop, HIG warns "people often move windows so that the bottom edge is below the bottom of the screen" ([HIG, Layout](https://developer.apple.com/design/human-interface-guidelines/layout)), so the bottom toolbar is dropped from 1024 up.

### 5. PWA standalone mode and safe areas

- `standalone` excludes the URL bar; `minimal-ui` is the mode that "typically include[s] navigation controls like back, forward, reload" ([MDN, manifest display](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Manifest/Reference/display)). Safari on iOS and iPadOS does not support minimal-ui, and web.dev suggests adding your own back button when launched standalone, detected through the `display-mode` media query ([web.dev, App design](https://web.dev/learn/pwa/app-design)). Hence the in-app back arrow on Settings.
- web.dev: add `viewport-fit=cover`, then use `safe-area-inset-*` for critical content and interactive elements ([web.dev, App design](https://web.dev/learn/pwa/app-design)). MDN defines the four insets and shows `padding: ... calc(1em + env(safe-area-inset-bottom))` for a bottom bar ([MDN, env()](https://developer.mozilla.org/en-US/docs/Web/CSS/env)). The values are 0 when no inset applies, so the same CSS is safe on desktop.
- web.dev also says to update `<title>` on route changes (it becomes the window title) and to use `overscroll-behavior-y: contain` against accidental pull-to-refresh. That matters if the dashboard scrolls inside a standalone window.

### 6. Breakpoints

- Material window size classes: compact under 600dp, medium 600 to 839, expanded 840 to 1199, large 1200 to 1599, extra-large 1600 and up; classes describe window size, not device type, and change at runtime ([Android, Window size classes](https://developer.android.com/develop/ui/compose/layouts/adaptive/use-window-size-classes)). Apple's iOS size classes are only compact or regular and also warn against device or orientation checks ([HIG, Layout](https://developer.apple.com/design/human-interface-guidelines/layout)).
- Tailwind defaults: sm 640, md 768, lg 1024, xl 1280, 2xl 1536, mobile-first ([Tailwind, Responsive design](https://tailwindcss.com/docs/responsive-design)). The recommendation table uses these (treating dp as CSS px is an approximation, inference), with sm approximating Material's medium, lg approximating expanded, and 2xl standing in for the 1600 line. Since the nav pattern itself never changes, these breakpoints only decide labels, density and where edit actions sit, so exact match with Material is not needed.
- shadcn's sidebar hook treats under 768 as mobile ([shadcn/ui use-mobile.ts](https://raw.githubusercontent.com/shadcn-ui/ui/main/apps/v4/registry/new-york-v4/hooks/use-mobile.ts)). That is irrelevant unless the Sidebar is adopted later, but note it differs from the 640 used here.

### 7. shadcn and Base UI fit

- shadcn Sidebar supports Base UI, React Aria and Radix; modes `offcanvas`, `icon`, `none`; mobile uses a Sheet ([shadcn/ui, Sidebar](https://ui.shadcn.com/docs/components/sidebar)). The shadcn Drawer is now built on Base UI rather than Vaul ([shadcn/ui, Drawer](https://ui.shadcn.com/docs/components/drawer)).
- I found no shadcn bottom-tab-bar or app-bar component in the pages read; the top bar is plain `Button`/`Toggle`/`Tooltip` composition in a `<header>` with a `<nav>` landmark (inference). The Sidebar is the ready-made piece for the revisit trigger.
- Targets: WCAG 2.2 SC 2.5.8 (AA) requires 24 by 24 CSS px; the enhanced 2.5.5 uses 44 by 44 ([W3C, Understanding 2.5.8](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html)).

## Method notes and gaps

- The m3.material.io component and layout pages render client-side and returned no body text or 404, so Material guidance comes from Google's Android Developers docs and the MDC-Android component docs instead. Both are first-party but are implementation docs, not the design guidelines themselves. Recheck the m3.material.io navigation bar, rail and drawer guidelines in a browser if exact design wording is needed.
- Apple HIG text was read from Apple's own documentation JSON (`developer.apple.com/tutorials/data/design/human-interface-guidelines/*.json`), which backs the public HIG pages.
- Baymard was not used; its research is e-commerce specific and nothing on a three-destination tool app turned up.
- Not researched: Android system-back handling in installed PWAs, and hash versus history routing on GitHub Pages (both belong to the routing and PWA tickets).

## Open questions for the map

1. Where does "add another file" live when files are already open? The open-files bar is described as fixed and non-editable, so this is probably an app-bar button or a trailing `+` chip.
2. What panel actions does edit mode need (add, remove, reset layout)? That decides how much the bottom edit toolbar holds on touch.
3. Touch reorder and resize inside a scrolling page needs drag handles and gesture conflict rules (panel-editing ticket).
4. Settings as a route requires a router and a GitHub Pages fallback strategy.
