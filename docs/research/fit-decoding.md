# FIT decoding in the browser and the activity field catalogue

Research for [pwn233/f1t#2](https://github.com/pwn233/f1t/issues/2). Written 2026-12-27. Versions, dates and counts below were checked against the npm registry and GitHub on that day.

## 1. Recommendation

**Decode with `fit-file-parser` (npm, MIT), pinned to an exact version (7.2.0 today, never below 6.2.8), running inside a Web Worker. Put it behind a small f1t-owned adapter that turns its output into f1t's own activity model.**

Why, in order of weight:

1. **Licence.** `@garmin/fitsdk` is not open source. It ships under Garmin's "FIT Protocol License Agreement" (package.json says `SEE LICENSE IN LICENSE.txt`; GitHub reports "NOASSERTION"). Clause 2c bars distributing or making the Licensed Technology available to third parties, 2f bars benchmarking it, and clause 9 lets Garmin terminate on 30 days' notice and require deletion. A public GitHub Pages app that serves the SDK's code to every visitor sits uncomfortably close to 2c. Many apps use it anyway, but it is a decision for the owner, not a default. `fit-file-parser` is MIT. See section 3.
2. **Compressed timestamp headers.** `@garmin/fitsdk` 21.223.0 throws `unexpected compressed timestamp header found` on any record that uses one and returns everything decoded before it. `fit-file-parser` reconstructs the timestamps. Garmin's own protocol allows these headers, and I confirmed both behaviours at runtime (section 4).
3. **Everything else is a tie or close.** Both decode the sample file to the same values apart from naming and position units (including a device quirk, section 6), both handle developer fields, both run in a Worker, and the gzip bundle sizes are within about 5% of each other (about 64 to 67 kB). Both are fast enough that decode time will never matter: 9 ms for the 6.5k-record sample, 35 ms for 86k records (24 hours at 1 Hz) on this machine.

What `fit-file-parser` costs you, and the mitigations:

| Risk | Evidence | Mitigation |
|---|---|---|
| **Truncated files are rejected outright** (`File data exceeds input length`), even with default options. Garmin's SDK instead returns the partial messages plus an error. | Measured (section 4). Documented in its README: "declared data beyond the available input remain errors in every mode". | Before parsing, compare the header's declared data size to the real length; if the file is short, patch the 4-byte size in a copy and parse with `force: true`. Tested: the sample cut at 60% yielded 3,909 of 6,509 records; a synthetic file cut at 60% yielded 3,902 of 6,500 (one more than Garmin's decoder recovered from the same file). Show a "file is incomplete" banner. |
| **Fast release churn by a single maintainer.** Majors 4.0.0 to 7.2.0 between 2026-07-26 and 2026-12-23; the repo carries agent guidance (`.agent/README.md`) and agent-authored branches/PRs. | npm registry `time` map; CHANGELOG.md; commit log; README "Development". | Pin exact version, upgrade deliberately, keep a fixture-based regression suite (the synthetic generator in `fit-decoding-harness/` is a start). The f1t adapter isolates the rest of the app from API drift. |
| **Community-maintained profile, not Garmin's.** 127 messages / 1,462 fields vs Garmin's 128 / 1,593. | PROFILE.md; my diff of the two profiles. | For every message and field the dashboard needs, coverage is complete or larger than Garmin's (record: 87 vs 84, session: 169 vs 164, lap and event identical). Gaps are in `split` (80 fields), `split_summary` (58), three `tsb_*` diving messages, and `metabolic_calories` on `length` and `segment_lap`. Set `includeUnmappedMessages: true` so anything unmapped still reaches the Raw section by number and bytes. |
| `buffer` npm polyfill is a hard dependency. | package.json `dependencies`. | About 27.6 kB of the 312 kB minified bundle. Lives in the lazy Worker chunk, cached by the PWA. Accept. |
| Security: prototype pollution via crafted developer-field metadata (GHSA-gjg8-qvmp-pvp2). | CHANGELOG 6.2.8. | Fixed in 6.2.8; f1t opens untrusted files, so the floor is 6.2.8 (7.2.0 includes it). |

If the owner is comfortable with Garmin's licence, `@garmin/fitsdk` is a defensible alternative, and it has two real advantages: it is the reference implementation maintained by the format owner (releases every 2 to 4 weeks, 0 open issues), and it returns partial data from truncated files without any workaround. It needs a compressed-timestamp fallback (or a decision to accept losing those files) and gives positions in raw semicircles and camelCase names. The adapter boundary makes this a swap, not a rewrite.

Garmin's own guidance for Activity files is to **skip `checkIntegrity()`**, read as much as possible, and tell the user what went wrong: "When given the option, users would rather see part of their activity data versus none of their activity data" ([IsFIT, CheckIntegrity, Read recipe](https://developer.garmin.com/fit/cookbook/isfit-checkintegrity-read/)). With `fit-file-parser` that means leaving `force` at its default `true` (skips header and file CRC checks, faster) and optionally running a CRC check separately to decide whether to show a "checksum mismatch" warning.

## 2. Candidates

| Library | Latest (date) | Weekly downloads | Licence | Verdict |
|---|---|---|---|---|
| [`@garmin/fitsdk`](https://www.npmjs.com/package/@garmin/fitsdk) | 21.223.0 (2026-12-01) | 161,763 | Garmin FIT Protocol License (proprietary) | Strong technically, licence and compressed-timestamp gap |
| [`fit-file-parser`](https://www.npmjs.com/package/fit-file-parser) | 7.2.0 (2026-12-23) | 87,548 | MIT | **Recommended** |
| [`fit-decoder`](https://www.npmjs.com/package/fit-decoder) | 1.0.5 (2021-02-25) | 1,633 | MIT | Stale, not evaluated further |
| [`easy-fit`](https://www.npmjs.com/package/easy-fit) | 0.0.8 (2018-05-03) | 536 | MIT | Abandoned |
| [`fit-file-parser-typescript`](https://www.npmjs.com/package/fit-file-parser-typescript) | 1.20.1 (2024-11-26) | 379 | n/a | Fork of an older fit-file-parser, superseded |
| [`fit-file`](https://www.npmjs.com/package/fit-file) | 0.0.1-alpha.1 (2025-09-06) | 32 | n/a | Alpha, no adoption |
| [`@c2corg/fit-parser-extract-geometry`](https://www.npmjs.com/package/@c2corg/fit-parser-extract-geometry) | 2.0.0 (2026-11-06) | 738 | n/a | Geometry only, too narrow |

Sources: npm registry (`https://registry.npmjs.org/<pkg>`), npm downloads API (`https://api.npmjs.org/downloads/point/last-week/<pkg>`, window 2026-12-20 to 2026-12-26). I searched the registry for `fit file parser`, `garmin fit decoder`, `fit wasm parser` and `fit sdk garmin`; those were the only FIT decoders that surfaced. I did not look for WASM builds of the Go (`muktihari/fit`) or Rust FIT libraries: nothing packaged for the browser turned up on npm, and building one would add a toolchain this project does not otherwise need.

### Head-to-head on the questions in the ticket

| Question | `@garmin/fitsdk` 21.223.0 | `fit-file-parser` 7.2.0 |
|---|---|---|
| **Maintenance** | Format owner. 27 npm versions; releases 2026-10-06, 11-03, 11-17, 12-01. 82 stars, 0 open issues, last push 2026-12-01 ([repo](https://github.com/garmin/fit-javascript-sdk)). | One maintainer plus agents. 94 npm versions; 7.0.0 (12-16), 7.1.0 (12-19), 7.2.0 (12-23). 125 stars, 2 open issues, last push 2026-12-27 ([repo](https://github.com/jimmykane/fit-parser)). |
| **Bundle (esbuild 0.28.2, `--minify`, browser ESM, entry = decoder only)** | 435,391 B min / 63,563 B gzip. 412,673 B of that is `profile.js` and cannot be tree-shaken away because `Decoder` imports it. | 312,680 B min / 66,982 B gzip. `profile.js` is 227,835 B, `buffer` polyfill 27.6 kB. Its `/raw` entry (framing and CRC only, no profile) is 4.2 kB min / 1.7 kB gzip. |
| **Speed, 6.5k-record sample (267 kB)** | Not measured (see note). | 8.8 ms median main thread, 9.8 ms with CRC check. |
| **Speed, 36k records (10 h at 1 Hz, 1.08 MB)** | Not measured. | 12.8 ms, 44 ms with CRC. |
| **Speed, 86k records (24 h, 2.59 MB)** | Not measured. | 34.6 ms, 103 ms with CRC. |
| **Web Worker** | Pure JS, no Node or DOM APIs in the decoder (grep of `src/`). Needs `ArrayBuffer`, ES2022 private fields. Not run in a Worker by me. | Pure JS plus `buffer` polyfill. Run in a Worker: 18.5 ms parse and 42 ms round trip for the sample, 68.5 ms and 110 ms for 36k records (single cold run each, includes structured clone of the result). |
| **Input** | `Stream.fromArrayBuffer(buf)` ([README](https://github.com/garmin/fit-javascript-sdk#creating-streams)) | `parseAsync(ArrayBuffer)` ([README](https://github.com/jimmykane/fit-parser#inputs)) |
| **Developer fields** | Yes. Merged into each message under `developerFields`, keyed by an internal index (`{"0": 3700}`), names come from `fieldDescriptionMesgs` or the `fieldDescriptionListener` callback. Undescribed fields are skipped. | Yes. Merged into the message by field name (`"Core Temp": 3700`), plus `developer_data_ids` / `field_descriptions` lists, optional `includeRawDeveloperFields`. Handles descriptions that arrive after definitions. |
| **Compressed timestamps** | **Not supported.** `decoder.js` throws on the header; 1 of 11 records decoded in my test. | Supported, timestamps reconstructed; 11 of 11 records. |
| **Corrupt CRC** | `read()` returns all messages plus `errors: ["... CRC error"]`. | Default (`force: true`) ignores CRC; `force: false` rejects with `File CRC mismatch`. |
| **Truncated file** | `read()` returns the messages decoded so far plus `errors: ["... end of stream at byte N"]`: 3,901 of 6,500 records in my test. | **Rejects** with `File data exceeds input length`. Works if the header size is patched (3,902 of 6,500). |
| **Unknown fields/messages** | `includeUnknownData: true` keeps unknown fields by number; unknown messages are dropped. | `includeUnmappedMessages: true` keeps unknown fields and messages by number with exact bytes. |
| **Units and shape** | Camel-case names; positions stay in semicircles; `Date` timestamps. Many options (`applyScaleAndOffset`, `expandComponents`, `mergeHeartRates`, ...). | Snake-case names; positions already in degrees; `Date` timestamps; unit conversion options; `list` / `cascade` / `both` output; also encodes and edits FIT. |
| **Streaming** | No. Whole file in one `ArrayBuffer`; all messages retained in memory. | No. Same. |

**Note on speed for the Garmin SDK.** Clause 2f of Garmin's licence forbids using the Licensed Technology "for purposes of benchmarking or a competitive analysis of the Licensed Technology". I therefore ran it only for correctness (what it returns for each test file) and did not time it. Its cost is the same order of work as any whole-buffer JS decoder; if this number matters, whoever holds the licence can measure it.

## 3. The Garmin licence, in detail

Source: [LICENSE.txt](https://github.com/garmin/fit-javascript-sdk/blob/main/LICENSE.txt) (last updated October 12, 2022; shipped in the 21.223.0 npm package). I am not a lawyer; the points below are what the text says, flagged for the owner to judge.

- **1. Grant**: non-exclusive, royalty-free, non-transferable, non-sublicensable licence "for Licensee's internal business purposes, including to use the FIT protocol in any software created by Licensee".
- **2c**: Licensee shall not "distribute, publish, transfer or otherwise make available the Licensed Technology, or any features or functionality of the Licensed Technology, to any third party". A browser bundle that includes `profile.js` and the decoder, served to every visitor, is arguably "making available".
- **2d**: no distributing it so that it becomes subject to a licence that requires source disclosure or modification rights (an open-source f1t repo vendoring the SDK could trip this).
- **2f**: no benchmarking or competitive analysis.
- **2g**: not for safety-critical or injury-capable applications (a training dashboard is probably fine).
- **5**: feedback and Modifications are licensed back to Garmin perpetually.
- **9, 10**: Garmin may terminate on 30 days' written notice, after which you must delete all copies; Garmin may force you onto newer versions at your cost.
- **7, 8**: indemnification runs to Garmin; Garmin's liability is capped at $100.

`fit-file-parser` is MIT ([LICENSE](https://github.com/jimmykane/fit-parser/blob/main/LICENSE)). Its profile table is "ordinary project source maintained under the repository's MIT license" ([PROFILE.md](https://github.com/jimmykane/fit-parser/blob/main/PROFILE.md)). Caveat I could not resolve: Garmin's agreement defines the "Licensed Technology" as the SDK "that includes documentation describing the FIT protocol and related source code files", so whether an independent, MIT-licensed implementation of the format is entirely free of Garmin's terms is a legal question I did not assess. `fit-file-parser` has been published under MIT since 2018 and its profile is documented as independently maintained (PROFILE.md cites cross-checks against other open FIT libraries and an external test-file corpus).

## 4. How I measured, and what I saw

No Node.js on this machine, so I built and ran the libraries in headless Microsoft Edge 159 (Chromium) from a throwaway local web page. The harness is in [`fit-decoding-harness/`](fit-decoding-harness/) (page, Worker entry, build script, synthetic file generator). The tarballs were `npm pack`ed straight from the registry and bundled with the standalone `esbuild.exe` 0.28.2 from the `@esbuild/win32-x64` package (a native binary, no Node).

Test files:

- **Sample**: the supplied ROCKBROS M1PRO ride (267,548 B, 6,509 records). Not committed (it contains GPS tracks).
- **Synthetic**, written by `genfit.py` with a from-scratch FIT writer (header CRC, file CRC, little-endian): 6,500 records, 36,000 (10 h at 1 Hz), 86,400 (24 h) with lat/long, distance, speed, altitude, HR, cadence, power, temperature plus lap, session, activity; plus a bad-file-CRC variant, a version cut at 60%, an 11-record file using compressed timestamp headers, and a 10-record file with one developer field. I cross-checked the 6,500-record and developer-field files with Python `fitdecode`, which parsed them.

Timings are median of 10 runs after one warm-up (3 runs for the 24 h file), main thread, `parseAsync` with default options (`force: true`) and with `{ force: false }` (CRC validated):

| File | Records | Bytes | `fit-file-parser` default | `force:false` (CRC) |
|---|---|---|---|---|
| ROCKBROS sample | 6,509 | 267,548 | 8.8 ms | 9.8 ms |
| synthetic | 6,500 | 195,239 | 3.1 ms | 7.3 ms |
| synthetic 10 h | 36,000 | 1,080,239 | 12.8 ms | 44.0 ms |
| synthetic 24 h | 86,400 | 2,592,239 | 34.6 ms | 102.8 ms |

Worker (`fit-file-parser`, `{force:false}`, ArrayBuffer transferred in, `records` and `sessions` posted back): sample 18.5 ms in-Worker and 42 ms round trip; 10 h file 68.5 ms and 110 ms. These are single, cold runs and the round trip includes structured-cloning tens of thousands of record objects, which is why it dominates. A real implementation should post columnar `Float64Array`s (transferable, zero-copy) rather than arrays of objects.

Interpretation: decode CPU is a non-issue for any realistic file (a 24 h ride is 35 to 100 ms). The costs that matter for multi-file comparison are memory for N parsed files and the Worker-to-main copy, not parsing.

Behaviour on bad input (same files through both libraries):

| File | `fit-file-parser` default | `fit-file-parser` `force:false` | `@garmin/fitsdk` `read()` |
|---|---|---|---|
| Sample | 6,509 records | same | 6,509 records, `checkIntegrity()` true |
| Bad file CRC | 6,500 records | rejects `File CRC mismatch` | 6,500 records plus error `CRC error` |
| Cut at 60% | rejects `File data exceeds input length` | same | 3,901 records plus error `end of stream at byte 117142` |
| Cut at 60%, header size patched | 3,902 records | rejects `Header CRC mismatch` (the patch invalidates the header CRC) | not tested |
| Compressed timestamps (11 records) | 11 records, timestamps correct | same | 1 record plus error `unexpected compressed timestamp header found` |
| One developer field | `"Core Temp": 3700` on each record | same | `developerFields: {"0": 3700}` |

Garmin source for the compressed-timestamp behaviour: `src/decoder.js`, `#decodeNextRecord()` routes headers with bit 7 set to `#decodeCompressedTimestampDataMessage()`, whose body is `this.#throwError("unexpected compressed timestamp header found")` ([file](https://github.com/garmin/fit-javascript-sdk/blob/main/src/decoder.js)). `read()` wraps decoding in try/catch, pushes the error into `errors` and returns the partial `messages` in a `finally` block (same file).

Caveats: one machine, one browser, synthetic files for the large cases (real multi-hour files carry more message variety), single process, no memory profiling.

## 5. FIT concepts the UI has to respect

All from Garmin's docs unless noted.

- **Which messages an Activity file has**: required are `file_id` (type 4, first message), `activity` (exactly one; often last), `session` (one or more), `lap` (at least one per session), `record` ([Activity File](https://developer.garmin.com/fit/file-types/activity/)). Everything else is optional, and "any valid messages may be included". Surveying real files is the recommended way to find what is out there ([Decoding Activity Files](https://developer.garmin.com/fit/cookbook/decoding-activity-files/)).
- **A file can be truncated, so `session` and `activity` may be missing.** Fix: synthesise a session from first and last record timestamps (same recipe page, "Truncated or Corrupt Files"). Also: do not infer file type from message contents; check `file_id.type` (same page).
- **Summary first vs summary last.** Read the whole file, group by message type, then assign records, events and laps to sessions by timestamp span ("Parsing Messages"). Laps can also use `session.first_lap_index` and `num_laps`, but not every manufacturer sets them.
- **Multi-sport files** have one `session` per leg, including transitions.
- **Three durations**: elapsed (wall clock), timer (excludes paused time), moving (timer, only while moving; `total_moving_time` is rare on devices). Always `moving <= timer <= elapsed` ([Durations](https://developer.garmin.com/fit/cookbook/durations/)). The sample has elapsed 10,471 s vs timer 6,509 s because of pauses.
- **Smart Recording**: records may be at irregular intervals. Chart on timestamps, not record index. Timer `event` messages (`event=timer`, `event_type=start|stop`) mark pauses; use them to break lines ([Decoding Activity Files](https://developer.garmin.com/fit/cookbook/decoding-activity-files/)).
- **Fields can appear and disappear mid-file** (sensor pairs late, GPS lock, multi-sport legs), so build the set of record fields by scanning all records, not the first ([same page](https://developer.garmin.com/fit/cookbook/decoding-activity-files/)).
- **Timestamps** are seconds since 1989-12-31T00:00:00Z. Local time = `activity.local_timestamp - activity.timestamp` offset when present; not every maker sets it, fallback is a lookup from the first GPS point ([same page](https://developer.garmin.com/fit/cookbook/decoding-activity-files/)).
- **Positions** are `sint32` semicircles; degrees = semicircles x 180 / 2^31 (FIT profile unit). `fit-file-parser` returns degrees already.
- **Invalid values**: every base type has a reserved "invalid" bit pattern meaning "not recorded". Garmin's decoder skips fields whose raw value is entirely invalid (`onlyInvalidValues` in `decoder.js`); `fit-file-parser` documents that all profile fields are optional and invalid entries inside arrays become `null`. In the sample, absent metrics (power, cadence) are simply absent keys. A present `0` is a real value, and some devices write 0 for unsupported metrics (the sample's `normalized_power` is 0 in lap and session), so panels should not key on mere presence for power and cadence.
- **Scale and offset** (e.g. `altitude` is `raw / 5 - 500`) and **components** (`speed` expands into `enhanced_speed`; `altitude` into `enhanced_altitude`) are applied by both libraries by default. Many devices write both the legacy and the `enhanced_*` field.
- **Developer data**: `developer_data_id` plus `field_description` messages describe custom fields (name, units, base type, optional `native_mesg_num` and `native_field_num` hint that it is the same quantity as a native field), then message definitions carry those fields, commonly on `record`, `lap` and `session`, from Connect IQ apps. FIT protocol 2.0 is required; up to 255 `developer_data_id` messages per file ([Developer Data](https://developer.garmin.com/fit/cookbook/developer-data/)). Display name plus units come from the description, so the UI can chart them generically.
- **`hr` messages** carry compressed heart rate samples from store-and-forward HRMs. Garmin's decoder has `mergeHeartRates` (default true) to fold them into `record`; I found no equivalent merge step in `fit-file-parser` (its README does not mention one; I did not test an HR-message file), so f1t may need to merge them itself (flag for a later ticket).
- **`hrv` messages** hold arrays of RR intervals in seconds, with no timestamp; they are interleaved with records and events in time order and must be synchronised by position ([Activity File](https://developer.garmin.com/fit/file-types/activity/)).
- **Concatenated files**: a `.fit` can contain several complete FIT files back to back. Garmin's `read()` loops over files; `fit-file-parser` has `parseFilesAsync()` (separate results) while `parseAsync()` returns only the first.
- **Header**: 12 or 14 bytes; `.FIT` at bytes 8 to 11; data size in bytes 4 to 7; trailing 2-byte CRC.

## 6. Observed in the sample file

ROCKBROS M1PRO, summary-last, FIT protocol 2.0, profile 21.13, **big-endian** architecture, no compressed timestamps, no developer fields.

| Message | Count | Fields present |
|---|---|---|
| `file_id` | 1 | `type`, `manufacturer` (359, returned numerically by `fit-file-parser`), `product`, `serial_number`, `time_created`, `product_name` |
| `device_info` | 1 | `timestamp`, `device_index`, `manufacturer`, `serial_number`, `product_name`, `software_version`, `hardware_version` |
| `event` | 22 | `timestamp`, `event`, `event_type` (the first is `timer` / `start`) |
| `record` | 6,509 | `timestamp`, `position_lat`, `position_long`, `distance`, `enhanced_speed`, `enhanced_altitude`, `altitude`, `speed`, `grade`, `heart_rate`, `temperature` |
| `lap` | 1 | `timestamp`, `start_time`, `end_position_lat/long`, `total_elapsed_time`, `total_timer_time`, `total_distance`, `normalized_power` (0) |
| `session` | 1 | 40 fields: summary speeds/altitudes (plain and enhanced), `total_ascent`/`descent`, grades, HR avg/min/max, temperature avg/min/max, `total_moving_time`, `sport` cycling, `sub_sport` road, start/end position, bounding box `nec_*`/`swc_*`, `normalized_power` (0) |
| `activity` | 1 | `timestamp`, `total_timer_time`, `local_timestamp`, `num_sessions`, `type`, `event`, `event_type` |

Quirks worth encoding as tests:

1. **`enhanced_speed` and `enhanced_altitude` are declared 8 bytes wide as `uint32`, i.e. a 2-element array holding the same value twice** (verified at byte level: `00000e68 00000e68`). The profile says scalar. Both libraries return the scalar (first element) with correct scaling, so this just works, but a different decoder might return an array.
2. Both `altitude`/`speed` and `enhanced_altitude`/`enhanced_speed` are present, with identical values. The adapter should prefer `enhanced_*` and fall back to the legacy field.
3. **Zero-valued summary fields** (`normalized_power` = 0) must not light up a Power panel; the absence of `power` and `cadence` keys in the records is the true signal.
4. Records are one per timer second (6,509 records = `total_timer_time` 6,509 s), while elapsed time is 10,471 s, so the timeline needs the timer events to show the pauses.
5. Position, grade and temperature are present on every record: Route map, Grade and Temperature panels light up; no Power, Cadence, HRV.

## 7. Field catalogue

Generated from the FIT Profile shipped in `@garmin/fitsdk` 21.223.0 (profile version 21.223, 128 messages, 219 types; `src/profile.js`, read as data to list names, units and scales) and cross-checked against Garmin's Activity File page. `fit-file-parser` 7.2.0 uses the same snake_case names (`position_lat`); `@garmin/fitsdk` returns the camelCase form (`positionLat`). Field numbers are stable across both. Only the messages an Activity file can reasonably carry are listed; the profile also has monitoring, sleep, HSA, golf and diving-config messages that appear in other file types.

### 7.1 Message types an Activity file can carry

| Tier | Message (mesg_num) | Role | UI hook |
|---|---|---|---|
| **Required** | `file_id` (0) | File type, maker, product, serial, `time_created`. First message. | Summary header, Details > Device |
| | `activity` (34) | Count of sessions, `local_timestamp`, total timer time. | Time zone offset; session count |
| | `session` (18) | Per-sport summary: 164 fields. | Summary panel |
| | `lap` (19) | Per-lap summary: 134 fields. | Details > Laps |
| | `record` (20) | Time series: 84 fields. | Route map, every metric chart |
| **Common optional** | `device_info` (23) | Creator device plus every paired sensor (HR strap, power meter, radar, di2), battery status, firmware. | Details > Device |
| | `event` (21) | Timer start/stop, laps, alerts, gear changes, rider position. | Chart pause gaps; event markers |
| | `file_creator` (49) | Software and hardware version of the writer. | Details > Device |
| | `device_settings` (2) | UTC offset, time zone, screens, etc. | Time zone fallback |
| | `user_profile` (3) | Age, weight, height, resting HR, max HR defaults, unit settings. | Optional zones; unit hints |
| | `zones_target` (7) | Max HR, threshold HR, FTP. | HR/power zone boundaries |
| | `time_in_zone` (216) | Time in HR/speed/cadence/power zones plus zone boundaries per session or lap. | Zone bars without recomputing |
| | `hrv` (78) | RR intervals (s), untimestamped. | HRV panel |
| | `hr` (132) | Compressed HR samples. | Merge into records |
| | `length` (101) | Pool-swim lengths. | Swim lengths table |
| | `segment_lap` (142) | Live-segment results (96 fields). | Laps list variant |
| | `workout` (26), `workout_step` (27), `workout_session` (158) | Structured workout that was followed; laps reference `wkt_step_index`. | Details > Workout |
| | `climb_pro` (317) | Climb start/top/end with category. | Map markers; elevation overlay |
| | `split` (312), `split_summary` (313) | Run/ski/climb splits. | Details > Laps (variant) |
| | `set` (225) | Strength sets. | Details (strength) |
| | `sport` (12) | Sport name. | Summary |
| | `training_file` (72) | Reference to another file. | Details > Raw |
| | `battery` (104) | Battery capacity samples. | Details > Device |
| | `gps_metadata` (160), `camera_event` (161) | Raw GPS sub-second data, action-camera markers. | Raw only |
| | `developer_data_id` (207), `field_description` (206) | Describe developer fields. | Generic custom-metric charts |
| **Rare or device-specific** (in the profile; I have no real-file evidence of how often they occur) | Sensor streams: `accelerometer_data` (165), `gyroscope_data` (164), `magnetometer_data` (208), `barometer_data` (209), `three_d_sensor_calibration` (167), `one_d_sensor_calibration` (210), `beat_intervals` (290), `raw_bbi` (372) | High-rate raw sensor logs, rare. | Raw only |
| | Dive: `dive_summary` (268), `dive_gas` (259), `tank_update` (319), `tank_summary` (323), `dive_settings` (258), `dive_alarm` (262), `dive_apnea_alarm` (393) | Dive activities. | Out of scope for now |
| | Misc: `respiration_rate` (297), `spo2_data` (269), `stress_level` (227), `jump` (285), `chrono_shot_*` (387, 388), `memo_glob` (145), `ant_rx`/`ant_tx`/`ant_channel_id` (80, 81, 82), `obdii_data` (174), `nmea_sentence` (177), `aviation_attitude` (178), `video*` (169, 184 to 187), `weather_conditions` (128), `weather_alert` (129), `exd_*` (200 to 202) | May appear in files from specific devices. | Details > Raw |

Rule for the Details > Raw section: render every decoded message by name and count, plus `unmapped_messages` / unknown message numbers; do not hard-code the list above.

### 7.2 `record` (20): the chart and map source

Unit column is the unit after scale and offset. Every field is optional per record.


**Time, position, motion**

| # | Field | Unit | Notes |
|---|---|---|---|
| 253 | `timestamp` | s |  |
| 0 | `position_lat` | semicircles |  |
| 1 | `position_long` | semicircles |  |
| 5 | `distance` | m | scale 100 |
| 6 | `speed` | m/s | scale 1000, expands to 73 |
| 73 | `enhanced_speed` | m/s | scale 1000 |
| 2 | `altitude` | m | scale 5, offset 500, expands to 78 |
| 78 | `enhanced_altitude` | m | scale 5, offset 500 |
| 9 | `grade` | % | scale 100 |
| 32 | `vertical_speed` | m/s | scale 1000 |
| 31 | `gps_accuracy` | m |  |
| 11 | `time_from_course` | s | scale 1000 |
| 33 | `calories` | kcal |  |

**Heart, body, environment**

| # | Field | Unit | Notes |
|---|---|---|---|
| 3 | `heart_rate` | bpm |  |
| 13 | `temperature` | C |  |
| 139 | `core_temperature` | C | scale 100 |
| 99 | `respiration_rate` | (source of 108) | expands to 108 |
| 108 | `enhanced_respiration_rate` | Breaths/min | scale 100 |
| 116 | `current_stress` |  | scale 100 |
| 54 | `total_hemoglobin_conc` | g/dL | scale 100 |
| 55 | `total_hemoglobin_conc_min` | g/dL | scale 100 |
| 56 | `total_hemoglobin_conc_max` | g/dL | scale 100 |
| 57 | `saturated_hemoglobin_percent` | % | scale 10 |
| 58 | `saturated_hemoglobin_percent_min` | % | scale 10 |
| 59 | `saturated_hemoglobin_percent_max` | % | scale 10 |

**Power and cycling**

| # | Field | Unit | Notes |
|---|---|---|---|
| 7 | `power` | watts |  |
| 4 | `cadence` | rpm |  |
| 52 | `cadence256` | rpm | scale 256 |
| 53 | `fractional_cadence` | rpm | scale 128 |
| 28 | `compressed_accumulated_power` | watts | expands to 29 |
| 29 | `accumulated_power` | watts |  |
| 30 | `left_right_balance` |  |  |
| 43 | `left_torque_effectiveness` | percent | scale 2 |
| 44 | `right_torque_effectiveness` | percent | scale 2 |
| 45 | `left_pedal_smoothness` | percent | scale 2 |
| 46 | `right_pedal_smoothness` | percent | scale 2 |
| 47 | `combined_pedal_smoothness` | percent | scale 2 |
| 67 | `left_pco` | mm |  |
| 68 | `right_pco` | mm |  |
| 69 | `left_power_phase` | degrees | array, scale 0.7111111 |
| 70 | `left_power_phase_peak` | degrees | array, scale 0.7111111 |
| 71 | `right_power_phase` | degrees | array, scale 0.7111111 |
| 72 | `right_power_phase_peak` | degrees | array, scale 0.7111111 |
| 10 | `resistance` |  |  |
| 12 | `cycle_length` | m | scale 100 |
| 87 | `cycle_length16` | m | scale 100 |
| 19 | `total_cycles` | cycles |  |

**Running dynamics**

| # | Field | Unit | Notes |
|---|---|---|---|
| 39 | `vertical_oscillation` | mm | scale 10 |
| 40 | `stance_time_percent` | percent | scale 100 |
| 41 | `stance_time` | ms | scale 10 |
| 83 | `vertical_ratio` | percent | scale 100 |
| 84 | `stance_time_balance` | percent | scale 100 |
| 85 | `step_length` | mm | scale 10 |

**Swim and ball sports**

| # | Field | Unit | Notes |
|---|---|---|---|
| 49 | `stroke_type` |  |  |
| 51 | `ball_speed` | m/s | scale 100 |
| 50 | `zone` |  |  |
| 42 | `activity_type` |  |  |

**E-bike**

| # | Field | Unit | Notes |
|---|---|---|---|
| 81 | `battery_soc` | percent | scale 2 |
| 82 | `motor_power` | watts |  |
| 117 | `ebike_travel_range` | km |  |
| 118 | `ebike_battery_level` | percent |  |
| 119 | `ebike_assist_mode` | depends on sensor |  |
| 120 | `ebike_assist_level_percent` | percent |  |

**Diving**

| # | Field | Unit | Notes |
|---|---|---|---|
| 91 | `absolute_pressure` | Pa |  |
| 92 | `depth` | m | scale 1000 |
| 93 | `next_stop_depth` | m | scale 1000 |
| 94 | `next_stop_time` | s |  |
| 95 | `time_to_surface` | s |  |
| 96 | `ndl_time` | s |  |
| 97 | `cns_load` | percent |  |
| 98 | `n2_load` | percent |  |
| 123 | `air_time_remaining` | s |  |
| 124 | `pressure_sac` | bar/min | scale 100 |
| 125 | `volume_sac` | L/min | scale 100 |
| 126 | `rmv` | L/min | scale 100 |
| 127 | `ascent_rate` | m/s | scale 1000 |
| 129 | `po2` | percent | scale 100 |

**Garmin analytics**

| # | Field | Unit | Notes |
|---|---|---|---|
| 114 | `grit` |  |  |
| 115 | `flow` |  |  |

**Plumbing (compressed or component sources, normally not shown)**

| # | Field | Unit | Notes |
|---|---|---|---|
| 8 | `compressed_speed_distance` | m/s,m | array, expands to 6/5 |
| 17 | `speed1s` | m/s | array, scale 16 |
| 18 | `cycles` | cycles | expands to 19 |
| 48 | `time128` | s | scale 128 |
| 62 | `device_index` |  |  |


Fields marked "expands to" are components: the device may send only the legacy field and the decoder then fills the enhanced one (or vice versa, as in the sample).

### 7.3 `session` (18), summary fields

Required in every summary message: `timestamp`, `start_time`, `total_elapsed_time`, `total_timer_time`. Further fields in the profile (164 in all):

`event`, `event_type`, `start_time`, `start_position_lat`, `start_position_long`, `sport`, `sub_sport`, `total_elapsed_time`, `total_timer_time`, `total_distance`, `total_cycles`, `total_calories`, `total_fat_calories`, `avg_speed`, `max_speed`, `avg_heart_rate`, `max_heart_rate`, `avg_cadence`, `max_cadence`, `avg_power`, `max_power`, `total_ascent`, `total_descent`, `total_training_effect`, `first_lap_index`, `num_laps`, `event_group`, `trigger`, `nec_lat`, `nec_long`, `swc_lat`, `swc_long`, `num_lengths`, `normalized_power`, `training_stress_score`, `intensity_factor`, `left_right_balance`, `end_position_lat`, `end_position_long`, `avg_stroke_count`, `avg_stroke_distance`, `swim_stroke`, `pool_length`, `threshold_power`, `pool_length_unit`, `num_active_lengths`, `total_work`, `avg_altitude`, `max_altitude`, `gps_accuracy`, `avg_grade`, `avg_pos_grade`, `avg_neg_grade`, `max_pos_grade`, `max_neg_grade`, `avg_temperature`, `max_temperature`, `total_moving_time`, `avg_pos_vertical_speed`, `avg_neg_vertical_speed`, `max_pos_vertical_speed`, `max_neg_vertical_speed`, `min_heart_rate`, `time_in_hr_zone`, `time_in_speed_zone`, `time_in_cadence_zone`, `time_in_power_zone`, `avg_lap_time`, `best_lap_index`, `min_altitude`, `active_time`, `avg_strokes_per_length`, `avg_swolf`, `player_score`, `opponent_score`, `opponent_name`, `stroke_count`, `zone_count`, `max_ball_speed`, `avg_ball_speed`, `avg_vertical_oscillation`, `avg_stance_time_percent`, `avg_stance_time`, `avg_fractional_cadence`, `max_fractional_cadence`, `total_fractional_cycles`, `avg_total_hemoglobin_conc`, `min_total_hemoglobin_conc`, `max_total_hemoglobin_conc`, `avg_saturated_hemoglobin_percent`, `min_saturated_hemoglobin_percent`, `max_saturated_hemoglobin_percent`, `avg_left_torque_effectiveness`, `avg_right_torque_effectiveness`, `avg_left_pedal_smoothness`, `avg_right_pedal_smoothness`, `avg_combined_pedal_smoothness`, `num_segment_laps`, `front_gear_shift_count`, `rear_gear_shift_count`, `sport_profile_name`, `sport_index`, `time_standing`, `stand_count`, `avg_left_pco`, `avg_right_pco`, `avg_left_power_phase`, `avg_left_power_phase_peak`, `avg_right_power_phase`, `avg_right_power_phase_peak`, `avg_power_position`, `max_power_position`, `avg_cadence_position`, `max_cadence_position`, `enhanced_avg_speed`, `enhanced_max_speed`, `enhanced_avg_altitude`, `enhanced_min_altitude`, `enhanced_max_altitude`, `avg_lev_motor_power`, `max_lev_motor_power`, `lev_battery_consumption`, `avg_vertical_ratio`, `avg_stance_time_balance`, `avg_step_length`, `total_anaerobic_training_effect`, `avg_vam`, `avg_depth`, `max_depth`, `surface_interval`, `start_cns`, `end_cns`, `start_n2`, `end_n2`, `avg_respiration_rate`, `max_respiration_rate`, `min_respiration_rate`, `min_temperature`, `o2_toxicity`, `dive_number`, `training_load_peak`, `enhanced_avg_respiration_rate`, `enhanced_max_respiration_rate`, `enhanced_min_respiration_rate`, `total_grit`, `total_flow`, `jump_count`, `avg_grit`, `avg_flow`, `workout_feel`, `workout_rpe`, `avg_spo2`, `avg_stress`, `metabolic_calories`, `sdrr_hrv`, `rmssd_hrv`, `total_fractional_ascent`, `total_fractional_descent`, `avg_core_temperature`, `min_core_temperature`, `max_core_temperature`, `avg_grade_adjusted_speed`, `timestamp`, `message_index`

### 7.4 `lap` (19), summary fields

134 fields, mostly the same quantities as `session`, plus per-lap extras (`lap_trigger`, `wkt_step_index`, `repetition_num`, `first_length_index`, `intensity`):

`event`, `event_type`, `start_time`, `start_position_lat`, `start_position_long`, `end_position_lat`, `end_position_long`, `total_elapsed_time`, `total_timer_time`, `total_distance`, `total_cycles`, `total_calories`, `total_fat_calories`, `avg_speed`, `max_speed`, `avg_heart_rate`, `max_heart_rate`, `avg_cadence`, `max_cadence`, `avg_power`, `max_power`, `total_ascent`, `total_descent`, `intensity`, `lap_trigger`, `sport`, `event_group`, `nec_lat`, `nec_long`, `swc_lat`, `swc_long`, `num_lengths`, `normalized_power`, `left_right_balance`, `first_length_index`, `avg_stroke_distance`, `swim_stroke`, `sub_sport`, `num_active_lengths`, `total_work`, `avg_altitude`, `max_altitude`, `gps_accuracy`, `avg_grade`, `avg_pos_grade`, `avg_neg_grade`, `max_pos_grade`, `max_neg_grade`, `avg_temperature`, `max_temperature`, `total_moving_time`, `avg_pos_vertical_speed`, `avg_neg_vertical_speed`, `max_pos_vertical_speed`, `max_neg_vertical_speed`, `time_in_hr_zone`, `time_in_speed_zone`, `time_in_cadence_zone`, `time_in_power_zone`, `repetition_num`, `min_altitude`, `min_heart_rate`, `active_time`, `wkt_step_index`, `avg_swolf`, `opponent_score`, `stroke_count`, `zone_count`, `avg_vertical_oscillation`, `avg_stance_time_percent`, `avg_stance_time`, `avg_fractional_cadence`, `max_fractional_cadence`, `total_fractional_cycles`, `player_score`, `avg_total_hemoglobin_conc`, `min_total_hemoglobin_conc`, `max_total_hemoglobin_conc`, `avg_saturated_hemoglobin_percent`, `min_saturated_hemoglobin_percent`, `max_saturated_hemoglobin_percent`, `avg_strokes_per_length`, `avg_left_torque_effectiveness`, `avg_right_torque_effectiveness`, `avg_left_pedal_smoothness`, `avg_right_pedal_smoothness`, `avg_combined_pedal_smoothness`, `front_gear_shift_count`, `rear_gear_shift_count`, `time_standing`, `stand_count`, `avg_left_pco`, `avg_right_pco`, `avg_left_power_phase`, `avg_left_power_phase_peak`, `avg_right_power_phase`, `avg_right_power_phase_peak`, `avg_power_position`, `max_power_position`, `avg_cadence_position`, `max_cadence_position`, `enhanced_avg_speed`, `enhanced_max_speed`, `enhanced_avg_altitude`, `enhanced_min_altitude`, `enhanced_max_altitude`, `avg_lev_motor_power`, `max_lev_motor_power`, `lev_battery_consumption`, `avg_vertical_ratio`, `avg_stance_time_balance`, `avg_step_length`, `avg_vam`, `avg_depth`, `max_depth`, `min_temperature`, `enhanced_avg_respiration_rate`, `enhanced_max_respiration_rate`, `avg_respiration_rate`, `max_respiration_rate`, `total_grit`, `total_flow`, `jump_count`, `avg_grit`, `avg_flow`, `metabolic_calories`, `total_fractional_ascent`, `total_fractional_descent`, `avg_core_temperature`, `min_core_temperature`, `max_core_temperature`, `avg_grade_adjusted_speed`, `timestamp`, `message_index`

`lap_trigger` values: `manual`, `time`, `distance`, `position_start`, `position_lap`, `position_waypoint`, `position_marked`, `session_end`, `fitness_equipment`. `session.trigger` values: `activity_end`, `manual`, `auto_multi_sport`, `fitness_equipment`.

### 7.5 `event` (21)

Fields: `event`, `event_type`, `data16`, `data`, `event_group`, `score`, `opponent_score`, `front_gear_num`, `front_gear`, `rear_gear_num`, `rear_gear`, `device_index`, `activity_type`, `start_timestamp` (s), `radar_threat_level_max`, `radar_threat_count`, `radar_threat_avg_approach_speed` (m/s), `radar_threat_max_approach_speed` (m/s), `timestamp` (s)

`event` enum (`timer`, `workout`, `workout_step`, `power_down`, `power_up`, `off_course`, `session`, `lap`, `course_point`, `battery`, `virtual_partner_pace`, `hr_high_alert`, `hr_low_alert`, `speed_high_alert`, `speed_low_alert`, `cad_high_alert`, `cad_low_alert`, `power_high_alert`, `power_low_alert`, `recovery_hr`, `battery_low`, `time_duration_alert`, `distance_duration_alert`, `calorie_duration_alert`, `activity`, `fitness_equipment`, `length`, `user_marker`, `sport_point`, `calibration`, `front_gear_change`, `rear_gear_change`, `rider_position_change`, `elev_high_alert`, `elev_low_alert`, `comm_timeout`, `auto_activity_detect`, `dive_alert`, `dive_gas_switched`, `tank_pressure_reserve`, `tank_pressure_critical`, `tank_lost`, `radar_threat_alert`, `tank_battery_low`, `tank_pod_connected`, `tank_pod_disconnected`).

`event_type` enum: `start`, `stop`, `consecutive_depreciated`, `marker`, `stop_all`, `begin_depreciated`, `end_depreciated`, `end_all_depreciated`, `stop_disable`, `stop_disable_all`.

`timer` start/stop pairs are the pause markers. `data` and `data16` are polymorphic: their meaning depends on `event` (the profile defines sub-fields; the Garmin README shows `gear_change_data` for gear events). I did not test sub-field expansion in `fit-file-parser`.

### 7.6 `device_info` (23)

Fields: `device_index`, `device_type`, `manufacturer`, `serial_number`, `product`, `software_version`, `hardware_version`, `cum_operating_time` (s), `battery_voltage` (V), `battery_status`, `sensor_position`, `descriptor`, `ant_transmission_type`, `ant_device_number`, `ant_network`, `source_type`, `product_name`, `battery_level` (%), `timestamp` (s)

`device_index` 0 means the creator (the recording device); other values are accessories. `battery_status` enum: `new, good, ok, low, critical, charging, unknown`. `source_type`: `ant, antplus, bluetooth, bluetooth_low_energy, wifi, local`. Garmin recommends writing one creator `device_info` with manufacturer and a friendly `product_name` ([Activity File](https://developer.garmin.com/fit/file-types/activity/)).

### 7.7 Smaller messages

- `file_id` (0): `type`, `manufacturer`, `product`, `serial_number`, `time_created`, `number`, `product_name`
- `activity` (34): `total_timer_time` (s), `num_sessions`, `type`, `event`, `event_type`, `local_timestamp`, `event_group`, `timestamp`
- `length` (101): `event`, `event_type`, `start_time`, `total_elapsed_time` (s), `total_timer_time` (s), `total_strokes` (strokes), `avg_speed` (m/s), `swim_stroke` (swim_stroke), `avg_swimming_cadence` (strokes/min), `event_group`, `total_calories` (kcal), `length_type`, `player_score`, `opponent_score`, `stroke_count` (counts), `zone_count` (counts), `enhanced_avg_respiration_rate` (Breaths/min), `enhanced_max_respiration_rate` (Breaths/min), `avg_respiration_rate`, `max_respiration_rate`, `metabolic_calories` (kcal), `timestamp`, `message_index`
- `hr` (132): `fractional_timestamp` (s), `time256` (s), `filtered_bpm` (bpm), `event_timestamp` (s), `event_timestamp12` (s), `timestamp`
- `hrv` (78): `time` (s, array of RR intervals).
- `time_in_zone` (216): `reference_mesg`, `reference_index`, `time_in_hr_zone` (s), `time_in_speed_zone` (s), `time_in_cadence_zone` (s), `time_in_power_zone` (s), `hr_zone_high_boundary` (bpm), `speed_zone_high_boundary` (m/s), `cadence_zone_high_bondary` (rpm), `power_zone_high_boundary` (watts), `hr_calc_type`, `max_heart_rate`, `resting_heart_rate`, `threshold_heart_rate`, `pwr_calc_type`, `functional_threshold_power`, `timestamp` (s)
- `climb_pro` (317): `position_lat` (semicircles), `position_long` (semicircles), `climb_pro_event`, `climb_number`, `climb_category`, `current_dist` (m), `timestamp` (s)
- `zones_target` (7): `max_heart_rate`, `threshold_heart_rate`, `functional_threshold_power`, `hr_calc_type`, `pwr_calc_type`
- `user_profile` (3): `friendly_name`, `gender`, `age`, `height`, `weight`, `language`, `elev_setting`, `weight_setting`, `resting_heart_rate`, `default_max_running_heart_rate`, `default_max_biking_heart_rate`, `default_max_heart_rate`, `hr_setting`, `speed_setting`, `dist_setting`, `power_setting`, `activity_class`, `position_setting`, `temperature_setting`, `local_id`, `global_id`, `wake_time`, `sleep_time`, `height_setting`, `user_running_step_length`, `user_walking_step_length`, `depth_setting`, `dive_count`, `message_index`
- `developer_data_id` (207): `developer_id`, `application_id`, `manufacturer_id`, `developer_data_index`, `application_version`
- `field_description` (206): `developer_data_index`, `field_definition_number`, `fit_base_type_id`, `field_name`, `array`, `components`, `scale`, `offset`, `units`, `bits`, `accumulate`, `fit_base_unit_id`, `native_mesg_num`, `native_field_num`
- `battery` (104): `capacity` (%), `timestamp`
- `gps_metadata` (160): `timestamp_ms` (ms), `position_lat` (semicircles), `position_long` (semicircles), `enhanced_altitude` (m), `enhanced_speed` (m/s), `heading` (degrees), `utc_timestamp` (s), `velocity` (m/s), `timestamp` (s)

### 7.8 How panels should adapt (proposal for the map to refine)

Presence is decided once, in the Worker, by scanning all records and sessions, not the first record.

| Panel | Shown when |
|---|---|
| Summary | Always. Prefer `session` fields; if no session (truncated file) synthesise from first and last record timestamps. |
| Route map | At least 2 records with valid `position_lat` and `position_long`. |
| Heart rate chart | Any `heart_rate` (or an `hr` message list merged in). |
| Speed chart | Any `enhanced_speed` or `speed`. |
| Altitude / grade charts | Any `enhanced_altitude` / `altitude`; any `grade`. |
| Temperature chart | Any `temperature`. |
| Power chart | Any `power` that is not all zero (also `accumulated_power`, left/right balance as sub-series). |
| Cadence chart | Any non-all-zero `cadence` (`cadence256` + `fractional_cadence` for precision). |
| Running dynamics | Any of `vertical_oscillation`, `stance_time`, `vertical_ratio`, `step_length`. |
| Respiration, core temp, stress | Any `enhanced_respiration_rate`, `core_temperature`, `current_stress`. |
| HRV | `hrv` messages present. |
| Developer-field charts | One per described numeric developer field on `record`. |
| Laps (Details) | Any `lap`; swim lengths table when `length` present. |
| Device (Details) | Any `device_info` or `file_id`. |
| Raw (Details) | Always; message name, count and field list from whatever was decoded plus unmapped data. |

## 8. Open questions this opens for the map

1. **Licence decision**: is the owner willing to ship Garmin's proprietary SDK to visitors? This research recommends not needing to.
2. **A decoder-neutral activity model** (columnar arrays per metric, timer-event segments, per-session slices) built in the Worker and transferred as typed arrays. Needed regardless of library; it also fixes the structured-clone cost seen in section 4 and the memory cost of comparing several files.
3. **Truncated-file UX**: header-size patch, "incomplete file" banner, synthesised session. Also a policy for bad CRC (show with a warning).
4. **Device-quirk normalisation** list and fixtures (enhanced arrays, zero summary fields, `enhanced_*` vs legacy, big-endian files, 2 timestamps). Collect more real files across makers before settling.
5. **`hr` message merging** is not done by `fit-file-parser` as far as I could tell (not verified at runtime); decide who owns it.
6. **Multi-session (triathlon) and concatenated-file** presentation.
7. **Comparing files**: align on elapsed vs timer vs distance; pauses make timer and wall clock diverge (sample: 10,471 s vs 6,509 s).
8. **Pin and update policy** for a fast-moving single-maintainer dependency.

## 9. Sources

Primary, all fetched 2026-12-27:

- npm registry: `https://registry.npmjs.org/@garmin/fitsdk`, `https://registry.npmjs.org/fit-file-parser` (versions, dates, dependencies, tarballs); `https://registry.npmjs.org/-/v1/search` (candidate search); `https://api.npmjs.org/downloads/point/last-week/<pkg>`.
- Garmin FIT JavaScript SDK: [README](https://github.com/garmin/fit-javascript-sdk/blob/main/README.md), [LICENSE.txt](https://github.com/garmin/fit-javascript-sdk/blob/main/LICENSE.txt), [src/decoder.js](https://github.com/garmin/fit-javascript-sdk/blob/main/src/decoder.js), [src/profile.js](https://github.com/garmin/fit-javascript-sdk/blob/main/src/profile.js), repo and commits via the GitHub API.
- fit-file-parser: [README](https://github.com/jimmykane/fit-parser/blob/main/README.md), [CHANGELOG.md](https://github.com/jimmykane/fit-parser/blob/main/CHANGELOG.md), [PROFILE.md](https://github.com/jimmykane/fit-parser/blob/main/PROFILE.md), [LICENSE](https://github.com/jimmykane/fit-parser/blob/main/LICENSE), `package.json`, and the published 7.2.0 tarball's `dist/` (`binary.js`, `profile.js`).
- Garmin FIT SDK docs (article source at `https://developer.garmin.com/fit/articles/...`): [Activity File](https://developer.garmin.com/fit/file-types/activity/), [Decoding Activity Files](https://developer.garmin.com/fit/cookbook/decoding-activity-files/), [IsFIT/CheckIntegrity/Read](https://developer.garmin.com/fit/cookbook/isfit-checkintegrity-read/), [Developer Data](https://developer.garmin.com/fit/cookbook/developer-data/), [Durations](https://developer.garmin.com/fit/cookbook/durations/), [Activity File Repair Tool](https://developer.garmin.com/fit/cookbook/activity-file-repair-tool/).
- My own measurements: section 4 and `fit-decoding-harness/`.

Not verified: the FIT binary protocol page (`developer.garmin.com/fit/protocol/`) did not render through my fetcher, so protocol-level statements (header layout, invalid base-type values, semicircle conversion) come from the SDK README, decoder source and the cookbook pages above rather than that page.
