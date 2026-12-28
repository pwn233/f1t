# f1t

A browser-only viewer for FIT activity files: open one or several, read them as an editable dashboard of panels, and compare them.

## Language

### Files and data

**Activity**:
One decoded FIT activity file as the app holds it: its sessions, laps, records and device info.
_Avoid_: Workout, ride, track, file (when meaning the decoded content)

**FIT file**:
The raw `.fit` bytes the user opens, before decoding.
_Avoid_: Upload, document

**Session**:
One sport segment inside a FIT file; a multisport file holds several, and each opened Session becomes its own Open file.
_Avoid_: Leg, segment, part

**Open files**:
The set of Activities currently loaded in the Viewer.
_Avoid_: Uploads, history

**Visible file**:
An Open file that is currently drawn in the panels; any Open file can be hidden without closing it.
_Avoid_: Active activity, selected file, enabled file

**Compare**:
The state of having two or more Visible files; they are overlaid in the same panels automatically, with no separate mode.
_Avoid_: Diff, overlay mode, compare mode

**Metric**:
A measured quantity that varies over an Activity (speed, heart rate, altitude, temperature, ...).
_Avoid_: Channel, field, stream

**Stat**:
A single summary number for a whole Activity (distance, moving time, average heart rate, ...).
_Avoid_: KPI, total, metric (when meaning a single number)

**Computed stat**:
A Stat f1t derived from the per-second data because the file did not include it; always marked as computed.
_Avoid_: Estimated, calculated value

**Moving time**:
Time spent moving, with pauses left out; the meaning of "time" whenever Activities are lined up.
_Avoid_: Timer time, active time

### Screens and layout

**Landing**:
The screen shown when no files are open, centred on the drop zone.
_Avoid_: Home, upload page

**Viewer**:
The screen that displays Open files as a dashboard of panels.
_Avoid_: Dashboard page, display page

**File card**:
The fixed, non-editable, collapsible card at the top of the Viewer that shows the Open files and lets the user change, add, remove or switch them.
_Avoid_: Open-files bar, file input, file chip, header

**Primary file**:
The one Open file the user has chosen to compare others against; it stays primary even while hidden.
_Avoid_: Main file, selected file

**Baseline**:
The file Compare is measured against: the Primary file when it is visible, otherwise the next Visible file in list order. Its length sets the chart range.
_Avoid_: Base file, reference

**Cropped**:
Describes a compared file whose data runs past the Baseline's length; the excess is not drawn in the charts, and a note says so.
_Avoid_: Truncated, trimmed

**Settings sheet**:
The panel of app preferences that opens over the Viewer: a centred dialog on desktop, a bottom drawer on phones and tablets.
_Avoid_: Settings page, preferences screen

**Panel**:
One movable, resizable, hideable card on the Viewer grid showing one aspect of the data (Summary, Route map, a Metric chart, Details).
_Avoid_: Widget, section, card, tile

**Details panel**:
The Panel that holds collapsible Sections: Laps, Device, Raw messages.
_Avoid_: Info panel, metadata

**Section**:
A collapsible block inside the Details panel.
_Avoid_: Sub-panel, tab

**Layout**:
The order, size and visibility of every Panel on the Viewer grid.
_Avoid_: Arrangement, config

**Swap**:
Moving a Panel by dropping it on another: the two exchange places and each keeps its size.
_Avoid_: Reorder, reflow

**Lift**:
On a phone, holding a Panel still until it rises under the finger, ready to be dragged and Swapped.
_Avoid_: Pick up, grab mode

**Adaptive**:
The rule that a Stat, the Zones panel or an extra field chart appears only when a Visible file carries the data it needs. Core panels are not adaptive; they show a Placeholder instead.
_Avoid_: Dynamic, conditional

**Core panel**:
One of the always-present Panels: Summary, Route map, Details, and the seven Metric charts (Speed/Pace, Heart rate, Elevation, Power, Cadence, Temperature, Grade).
_Avoid_: Default panel, built-in panel

**Placeholder**:
What a Core panel shows, at full size, when no Visible file has its data.
_Avoid_: Empty state (for a single panel), blank panel
