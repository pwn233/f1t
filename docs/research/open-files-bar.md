# Open-files bar pattern (change, add, remove, switch)

Resolves wayfinder ticket [#5](https://github.com/pwn233/f1t/issues/5). Researched 2026-12-27.

Question: how should f1t show the open file(s) in the Viewer's fixed top section so that changing, adding, removing and switching files is obvious on touch and desktop, now that several files can be open and compared (overlaid in the same panels)?

## Recommendation

**Use a "file chip strip": one chip per open file, each chip is a menu trigger, plus a pinned "add file" button. The same component renders as a wide input-like field when one file is open.**

1. **One chip per file** (Material "input chip" semantics: a removable, user-supplied item). Content: colour swatch + index letter (A, B, C), a friendly label (`26 Dec · Ride · 42.3 km`), and a small chevron. The raw filename (`ROCKBROSM1PRO5E3C5-20261226183040.fit`) is secondary: shown as a second line in the one-file field, as the menu header, and as the tooltip/`title`. Never the primary label.
2. **Tapping/clicking the chip body opens a per-file menu** (Base UI `Menu`; optionally a bottom `Drawer` on phones): *Replace file*, *Show/Hide in charts*, *Make primary*, *Remove*. This puts "change", "switch" and "remove" behind one obvious, large target, and the chevron is the "tap to change" signal.
3. **Pinned "+ Add file" button** at the end of the bar, outside the scrolling area, with a text label on tablet and up and an icon plus `aria-label` on phones. It opens the system file picker with `multiple`. This is the only way to add on touch.
4. **Remove is always reachable from the menu** (and with Backspace/Delete when a chip is focused). Do not rely on a tiny inline x on phones. On pointer-fine desktop widths, an inline x may be shown, but only as a second, full-size target. Removal shows an **Undo** toast rather than a confirmation dialog (files are in memory, so undo is free).
5. **One file open = same component, wide.** The chip stretches to fill the bar and looks like an input: friendly label on line 1, filename on line 2, chevron on the right, with "+ Compare" beside it. When a second file arrives, the chip shrinks into the strip and nothing else about the bar changes.
6. **Overflow on narrow phones: single-row horizontal scroll with an edge fade**, not wrapping and not tabs. The strip scrolls the newly added chip into view. The "+" button stays pinned so it is never scrolled away.
7. **Per-file colour identity** from a colour-blind-safe set (Okabe-Ito subset), assigned by slot, always paired with a non-colour cue (the letter A/B/C on the chip and a dash/marker pattern in charts). The bar doubles as the chart legend for compare.
8. **Drop-anywhere overlay is a desktop/tablet enhancement**, never the only path. A window-level drop adds the file(s); show a full-viewport "Drop to add" overlay while a file drag is active.
9. **Semantics:** do not use `role="tablist"`. Wrap the strip in a toolbar (Base UI `Toolbar`, one tab stop, arrow-key roving focus) labelled "Open files"; each chip is a menu button.

Touch geometry: chip visual height 32-36 px with a hit area of at least 44 px (Material's default minimum is 48dp; Apple says 44 pt; WCAG AAA is 44 CSS px, AA is 24 px with spacing). Space adjacent chips so hit areas do not overlap.

### Why not the alternatives

| Pattern | Verdict | Reason |
| --- | --- | --- |
| Native `<input type="file">` look | Reject as the display, keep as the mechanism | The browser renders it (button plus "No file chosen" or a count), it cannot show a friendly label or per-file remove, and you cannot set its value from script. Hide it and trigger it from our own buttons. |
| Tabs | Reject | Tabs imply one-at-a-time content switching. In compare, all files are visible at once. NN/g: "The fewer tabs, the better", overflowing tabs become a carousel that hides options, and tabs are for "clearly distinct content groups". Base UI `Tabs` documents no close control. Compare tools use rosters/legends/lists, not tabs (see survey). |
| Combobox / select | Reject for the bar | It models choosing from a known option list; f1t's files come from the device. Borrow its multi-value chip keyboard behaviour only (Base UI Combobox chips: Backspace/Delete removes a focused chip). |
| Tray / drawer as the primary view | Keep only as overflow | A hidden tray fails "obvious". Optionally a bottom sheet listing all files with full filenames if the strip proves too cramped (judgement, defer). |
| Wrapping chip rows | Use only on wide desktop if ever | Material's ChipGroup wraps by default, but a wrapping fixed bar grows in height and eats scarce phone viewport. |
| Drop-anywhere only | Reject as sole path | Phones offer no practical file-drag gesture (judgement, not researched) and users need a visible control to discover that adding is possible at all. |

## Open questions this raises for the map

- **iOS file picker may grey out `.fit` files** if we pass `accept=".fit"` (see Evidence 7). The "Add" and "Replace" buttons must be built with that in mind. Likely belongs in the file-opening ticket (#12 is marked as blocked by this one).
- **Maximum number of open files and palette size.** Comparable tools cap at 4 (Garmin Connect, cyclistshub analyzer) or 6 (jasonkuperberg.com). Recommend a cap of 6 matching a 6-colour palette; needs a decision.
- **"Switch" semantics.** In an overlay, switching means *primary/baseline* (Strava, GoldenCheetah) and *visibility* (intervals.icu), not "which file is shown". Panels that can only show one file (e.g. a single-activity summary) need a defined "primary file" rule. Decide in the panel/compare ticket.
- **Friendly label derivation** (date, sport, distance) depends on what the FIT parser reliably exposes; not researched here. Need a fallback to the filename while parsing or when fields are missing, and a disambiguator (time of day) for same-day, same-sport files.
- **Add vs replace on drop.** Recommendation: a drop always adds (with Undo). If the user mostly wants to swap, "Replace" lives in the menu. Worth a quick usability check.
- **Whether to restore open files on reload** (PWA) is out of scope here but affects whether the bar needs a "recent files" entry.

## Evidence

Legend: **[P]** primary source read directly; **[S]** secondary (forum, search-result summary, third-party). Items I could not verify are marked.

### 1. Compare tools use rosters/legends/lists, with a baseline, not tabs

- **GoldenCheetah Compare Pane [P]** ([wiki](https://github.com/GoldenCheetah/GoldenCheetah/wiki/UG_Compare-Pane_General)): items are added by drag and drop (the first can be dropped without opening the pane); listed as rows (Activities view columns: Athlete, Date, Time, Duration, Distance); checkboxes include or exclude single items; "the first item is always checked and serves as the comparison reference"; a "Clear" button removes all items; an OFF/ON button toggles compare mode. The page documents no per-item removal and does not describe colours.
- **Strava Effort Comparison [P]** ([support article](https://support.strava.com/en-us/articles/15402094-how-do-i-use-effort-comparison-on-strava), read via a search summary of the article): an "effort roster" lists the compared efforts; the first is the baseline and an up-arrow on a row makes another the baseline; a plus adds an athlete and an X removes one; coloured lines are plotted against a black baseline; web only. Roster-size limits (2 or 5) come from older press coverage and may have changed [S].
- **intervals.icu Compare Activities [P forum announcement]** ([thread](https://forum.intervals.icu/t/activity-compare-page/68311), [feature page](https://www.intervals.icu/features/compare-activities/)): each activity has a coloured dot in a legend at the top of the page; "Click the coloured dots to toggle activities on and off"; legend items also shift traces to align intervals and pick which activity shows on the map; activities are added by searching (name or #tag), ticking and pressing "Add"; "Multiple tabs for organizing different comparison sets" (tabs hold comparison sets, not individual files). No explicit remove is described in the sources I could read.
- **Garmin Connect [S]** ([support FAQ](https://support.garmin.com/en-AU/?faq=kw7iLT9A2t9ukOnHUqwc59), fetch returned 403; facts from a search summary and forums): select up to 4 activities in the list, then press Compare. I found no add/remove inside the compare view; you go back to the list to change the set.
- **Single-purpose FIT compare tools [S]:** jasonkuperberg.com ([page](https://jasonkuperberg.com/fit-file-viewer)) allows up to 6 files, loaded by dragging or choosing, with per-file "cards"; the page does not describe chips, colours or remove. cyclistshub ([page](https://www.cyclistshub.com/tools/fit-analyzer/)) allows up to 4 files with offset and trim tools. svaza/fitcompare ([README](https://github.com/svaza/fitcompare)) uses two labelled inputs, "File 1" and "File 2".
- **fitfileviewer.com and Runalyze:** I could not retrieve usable UI details from fitfileviewer.com (only a page title came back), so I make no claims about it. Runalyze's help index lists "Combine activities", Anova and trend tools, but no documented multi-file compare UI.
- **Takeaway:** every compare tool that overlays items uses a list/legend with a reference item, colour dots, and add/remove/hide controls. None uses tabs for the compared items.

### 2. Tabs: what the editor-tab products do, and why it does not transfer

- **VS Code [P]** ([UI docs](https://code.visualstudio.com/docs/getstarted/userinterface)): open files are tabs; preview tabs are italic; overflow is handled by an "Open Editors" list and dropdown, a scroll bar between tabs and editor, or optional wrapped tabs; tabs can be multi-selected; files can be dragged to any side of the editor region. The page documents keyboard close commands rather than a close button.
- **Figma desktop [P]** ([help](https://help.figma.com/hc/en-us/articles/5601429983767-Guide-to-the-Figma-desktop-app), via search summary): when more tabs are open than fit, a tab menu at the top right lists open and recently closed tabs; right-click gives "Close other tabs"/"Close all tabs"; split view shows two files, closed with an X.
- **Pattern worth borrowing:** a guaranteed list view for overflow (VS Code Open Editors, Figma tab menu), and a context menu for per-item actions. Tabs, though, switch between mutually exclusive views, which is not f1t's compare model.
- **NN/g [P]** ([tabs guidance](https://www.nngroup.com/articles/tabs-used-right/)): keep labels to 1-2 words; "The fewer tabs, the better"; overflow turns tabs into a carousel that hides options; use at least two selection indicators; tabs are likely wrong "if you don't find distinct groupings". Long friendly labels (`26 Dec · Ride · 42.3 km`) already break the 1-2 word rule.
- **Base UI Tabs [P]** ([docs](https://base-ui.com/react/components/tabs)): arrow keys move focus, Enter/Space activates; there is no close control or overflow handling in the component; if the selected tab is removed, a fallback is auto-selected.
- **WAI-ARIA APG Tabs [P]** ([pattern](https://www.w3.org/WAI/ARIA/apg/patterns/tabs/)): Delete may close a tab (focus moves to the next tab), and "the delete function is available in a context menu" (Shift+F10 opens a tab's popup menu). Useful precedent for Delete/Backspace and menu on our chips, even though we do not use the tab role.

### 3. Chips, remove affordances and touch targets

- **Material input chips [P]** ([material-web chip docs](https://github.com/material-components/material-web/blob/main/docs/components/chip.md)): input chips are "discrete pieces of information entered by a user"; "All input chips are removable"; removable chips have a trailing remove icon; no touch-size guidance on that page. ([Android Chip docs](https://github.com/material-components/material-components-android/blob/master/docs/components/Chip.md)): default chip height 32dp; minimum touch target 48dp by default (`ensureMinTouchTargetSize` is true), extended via an inset; ChipGroup wraps by default, and single-line "may necessitate wrapping the ChipGroup with a HorizontalScrollView".
- **Apple HIG [P]** ([Buttons](https://developer.apple.com/design/human-interface-guidelines/buttons)): "a button needs a hit region of at least 44x44 pt".
- **WCAG 2.2 [P]:** [SC 2.5.8](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html) (AA): at least 24x24 CSS px, except where a 24 px circle around an undersized target does not touch another target; [SC 2.5.5](https://www.w3.org/WAI/WCAG22/Understanding/target-size-enhanced.html) (AAA): 44x44 CSS px. So a 24 px inline x passes AA only with spacing; for a primary touch interface target 44.
- **Base UI Combobox chips [P]** ([docs](https://base-ui.com/react/components/combobox.md)): `Combobox.Chip` + `Combobox.ChipRemove`; Left Arrow from the input focuses chips; Backspace/Delete removes a focused chip; each remove button needs an `aria-label` naming the item (for us: "Remove ride 26 Dec"), and the chips container needs its own label. Base UI does not supply these strings.
- **Android accessibility [P]** ([principles](https://developer.android.com/guide/topics/ui/accessibility/principles)): expose swipe/gesture actions as alternative accessible actions, give actions meaningful labels (`onClickLabel`), and keep each item's label unique within a collection (so two files must not both read "Ride").

### 4. Components already in the stack

- **shadcn/ui `Attachment` [P]** ([docs](https://ui.shadcn.com/docs/components/base/attachment)): `Attachment` with `AttachmentMedia`, `AttachmentContent` (`AttachmentTitle` + `AttachmentDescription`), `AttachmentActions`, and `AttachmentGroup`, "a horizontally scrollable, snapping row". Remove is a user-supplied `AttachmentAction` button with `aria-label="Remove <file>"`. Closest ready-made fit for a one-file field (title = friendly label, description = filename) and for the strip. Verify it is available at the version we install.
- **shadcn/ui `Badge` [P]** ([docs](https://ui.shadcn.com/docs/components/base/badge)): no remove support (only `variant`, `className`), so it is the wrong base for removable chips.
- **Base UI `Menu`, `Toolbar`, `Drawer`, `Toast`, `Popover`, `Combobox` [P]** ([index](https://base-ui.com/llms.txt)). `Toolbar`: one keyboard-navigable container, left/right arrow roving focus, `aria-label` on icon-only controls ([docs](https://base-ui.com/react/components/toolbar.md)). `Drawer`: swipe to dismiss, snap points, bottom-sheet use, safe-area padding ([docs](https://base-ui.com/react/components/drawer.md)). `Menu`: trigger plus items, checkbox/radio items, submenus ([docs](https://base-ui.com/react/components/menu.md)).

### 5. Colour identity

- **WCAG SC 1.4.1 [P]** ([Understanding](https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html)): colour must not be the only visual means of conveying information, so each file needs a non-colour cue. Android's guidance says the same: use shapes, size, text or patterns along with colour ([principles](https://developer.android.com/guide/topics/ui/accessibility/principles)).
- **Okabe-Ito palette:** introduced by Okabe and Ito ([J*FLY colour universal design page](https://jfly.uni-koeln.de/color/)) and popularised by Wong, B. (2011), "Points of view: Color blindness", Nature Methods 8(6):441, [doi:10.1038/nmeth.1618](https://doi.org/10.1038/nmeth.1618). The J*FLY page I fetched shows the palette only as an image, so the hex values below come from secondary summaries **[S]**: orange `#E69F00`, sky blue `#56B4E9`, bluish green `#009E73`, yellow `#F0E442`, blue `#0072B2`, vermillion `#D55E00`, reddish purple `#CC79A7`, black `#000000`. Orange and sky blue are close in lightness [S].
- **Suggested 6 slots (judgement):** blue, vermillion, bluish green, reddish purple, orange, sky blue. Drop yellow (poor contrast on light backgrounds) and black (clashes with the theme foreground). Verify contrast against both themes. Slot 0 should be the app's single-file series colour so nothing recolours when file 2 is added. Colours are assigned by slot and stay stable when another file is removed.

### 6. File input, drop and PWA facts

- **`<input type="file">` [P]** ([MDN](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/input/file)): `multiple` allows several files; `accept` is only a hint ("doesn't validate the selected files"); "You cannot set the value of a file picker from a script"; the browser renders its own button and "No file chosen"-style UI that differs per platform.
- **Window-level drop [P]** ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/HTML_Drag_and_Drop_API/File_drag_and_drop)): the page must cancel `dragover` and `drop` on `window` or the browser may open the dropped file; use `dragenter`/`dragleave` to detect OS file drags because `dragstart`/`dragend` do not fire for them; read files from `dataTransfer.items[].getAsFile()`. This is exactly what a drop-anywhere overlay needs.
- **`showOpenFilePicker` [P]** ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/Window/showOpenFilePicker)): experimental, limited availability, secure context, needs a user gesture. Do not make it the only path; `<input type="file" multiple>` is the baseline.
- **Launch Handler / `launchQueue` [P]** ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/Launch_Handler_API)): experimental, limited availability. Opening `.fit` from the OS into the installed PWA is a bonus, not something the bar can depend on.

### 7. iOS picker caveat for `.fit` (surprise)

Two independent reports, both **[S]** (no Apple documentation found), say iOS Safari/WebKit greys out `.fit` files when `accept` lists the extension, because iOS has no registered type for it:

- intervals.icu forum, Dec 2022: "since iOS 16 ... the file picker dialog does not allow to choose files with the .fit extension"; .zip and .gz still work; workaround: rename to .GZ ([thread](https://forum.intervals.icu/t/ios-file-upload-for-fit-files-broken/25707)). The same thread reports iPad Safari sometimes appends `.txt`, giving greyed-out `.fit.txt` files.
- A Capacitor app PR tested in the iOS simulator: `accept=".fit,.gpx,.tcx,.zip,.gz"` greyed out the FIT/GPX/TCX files; `accept="application/octet-stream"` left all files selectable ([PR](https://github.com/openzigs/onyourleft/pull/3990)). Simulator only, not confirmed on a device.

Implication for the bar: the "Add"/"Replace" buttons on iOS probably must omit `accept` (or use `application/octet-stream`), then validate the extension/content after the pick and show a clear per-file error state on the chip. Needs a real-device test.

## Gaps in this research

- No hands-on use of any of the products; findings are from their docs, forum threads and search summaries.
- Strava's whole-activity overlay, Runalyze's compare UI and fitfileviewer.com's UI could not be verified.
- Material 3 and Apple HIG chip/tab pages are JavaScript-rendered and did not return text, so Material guidance comes from the material-web and material-components-android repos, and Apple's 44 pt figure from the Buttons page.
- The Okabe-Ito hex values and the iOS `.fit` behaviour rest on secondary sources.
