# Releasing f1t

The automated checks (lint, type-check, unit tests with an 80% coverage gate, Playwright smoke + axe, 20 screenshot baselines and the first-load size budget) run on every push. This page covers what they can't: checks on real devices, and the release steps themselves. See [SPEC.md](../SPEC.md) §9 and §11.

## Release steps

Releases come from a git tag, `release@v<version>`, matching `version` in `package.json`. The first is `release@v0.1.0`. Pushing the tag runs [`.github/workflows/release.yml`](../.github/workflows/release.yml): it checks the tag against `package.json`, runs every CI check, creates the GitHub Release (notes generated from the commits), then deploys the build that passed the checks to GitHub Pages. Pushes to branches, `main` included, only run checks; nothing else deploys.

1. Merge the work to `main`; CI must be green.
2. Make sure `version` in `package.json` is the version being released.
3. Run this checklist on the build that will ship (a local `bun run build && bun run preview`, or the deployed site).
4. Push the tag `release@v<version>`. The release workflow runs every check, creates the GitHub Release, then deploys to GitHub Pages.
5. Check the live site at https://pwn233.github.io/f1t/: Settings › About shows the new version and build. A tab left open on the old version should reload into the new one by itself within a minute or two of being used (from v0.2.1 on).

One-time setup before the first release:

1. Switch on GitHub Pages: **Settings › Pages › Source: GitHub Actions**.
2. Allow tags to deploy: **Settings › Environments › github-pages › Deployment branches and tags**: add the tag rule `release@v*` (by default only the default branch may deploy, so a release would stop at the deploy job).

## Manual checklist

Tick each item on the release build. Note the device and browser version next to it.

### Opening files

- [ ] **iOS Safari:** Choose files lets you pick a `.fit` file (the picker doesn't grey `.fit` out). If it does, drop the `accept` filter on the file inputs ([SPEC.md](../SPEC.md) §14).
- [ ] **Android Chrome:** pick a `.fit` file from Files and from Downloads; drop one onto the page from a file manager, if the device allows it.
- [ ] **Desktop Chrome or Edge, installed as an app:** right-click a `.fit` file › Open with › f1t opens it in the app (File Handling).
- [ ] **Android, installed as an app:** share a `.fit` file from another app to f1t; it opens (share target).
- [ ] "Try a sample ride" opens "Sample · Sky Lane · 23.5 km", with the OpenStreetMap credit on its second line.

### Offline (installed PWA)

- [ ] Install the app, open a file and look at the map once, then go offline (aeroplane mode).
- [ ] The app opens offline; the last files restore; charts work.
- [ ] The map shows the area you looked at before; elsewhere, tracks on a blank background with "Map background unavailable offline".
- [ ] "Try a sample ride" works offline.

### Speed (mid-range Android phone on 4G, SPEC §9)

- [ ] Landing usable within 2 s on a first visit, within 1 s on a repeat visit.
- [ ] Panels drawn within 0.5 s of opening a 2-hour ride (CI measures about 0.1 s on its desktop runner).

### Accessibility

- [ ] **Screen reader, quick pass** (VoiceOver on iOS or TalkBack on Android, and NVDA or Narrator on Windows): Landing, opening a file, the File card and its menu, a chart (it reads as a slider; ← and → move the cursor and the value is read out), the Settings sheet, edit mode via the panel ⋯ menu.
- [ ] Keyboard only on desktop: every control reachable with Tab, visible focus ring, Esc closes drawers, menus and edit mode.
- [ ] 200% browser zoom on desktop: nothing cut off or overlapping.

### Looks

- [ ] Light and dark, phone and desktop: no layout glitches on a real device (the screenshot tests cover Chromium only).
- [ ] Thai (Settings › Language › ไทย): text fits; no year shown anywhere yet. If one is added, decide Gregorian vs Buddhist calendar first ([SPEC.md](../SPEC.md) §14).
