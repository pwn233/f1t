# f1t stack research (issue #6)

Researched 2026-12-27 against primary sources (npm registry, official docs, upstream repos, MDN browser-compat-data). Node.js is not installed on the research machine, so nothing below was executed; every version number is read from the npm registry and every behaviour claim is cited. Where a claim is my inference rather than a source statement, it says "inference".

## Recommendations

### Versions to pin (all read from the npm registry on 2026-12-27)

| Package | Version | Published | Note |
|---|---|---|---|
| Node.js (build/CI) | `lts/*`, minimum 20.19 or 22.12 | n/a | Vite 8 and vite-plugin-pwa 2 both require it |
| `vite` | 8.4.6 | 2026-12-24 | Vite 8 builds with Rolldown |
| `react`, `react-dom` | 19.3.1 | 2026-10-14 | |
| `@vitejs/plugin-react` | 6.4.0 | 2026-12-22 | peer `vite ^8` |
| `tailwindcss`, `@tailwindcss/vite` | 4.3.5 | 2026-11-06 | `@tailwindcss/vite` peer includes `vite ^8` |
| `@base-ui/react` | 1.10.0 | 2026-12-18 | new package name; the old `@base-ui-components/react` stopped at 1.0.0-rc.0 |
| `shadcn` (CLI and `shadcn/tailwind.css`) | 4.24.1 | 2026-12-04 | |
| `cn` | 0.5.2 | 2026-11-02 | replaces `clsx` + `tailwind-merge`; shadcn components import it |
| `class-variance-authority` | 0.7.1 | n/a | |
| `tw-animate-css` | 1.5.0 | n/a | |
| `lucide-react` | 1.96.0 | n/a | |
| `vite-plugin-pwa` | 2.0.0 | 2026-10-03 | peer `vite` up to `^8`, `workbox-build ^7.4.1`, `workbox-window ^7.4.1` |
| `workbox-window` | 7.4.1 | n/a | |
| `@vite-pwa/assets-generator` | 2.0.0 | n/a | optional, for icons |
| `@fontsource/ibm-plex-mono` | 6.0.1 | 2026-12-27 | v6.0.0 was published 2 days ago; file names below verified on 6.0.1; the last 5.x is 5.3.2 |
| `@fontsource/ibm-plex-sans-thai` | 6.0.0 | 2026-12-25 | alt: `@fontsource/ibm-plex-sans-thai-looped` 6.0.0 |
| TypeScript | 7.1.2 (create-vite default) or `~6.0.3` | 2026-12-17 | see "TypeScript caveat" |
| GitHub Actions | `checkout` v7.0.1, `setup-node` v7.2.0, `configure-pages` v6.0.0, `upload-pages-artifact` v5.0.1, `deploy-pages` v5.0.1 | | pin to commit SHAs as Vite's own sample does |

### Setup in one paragraph per area

- **(a) shadcn + Base UI, manual install.** Base UI is selected by one string in `components.json`: `"style": "base-nova"` (the other Base UI styles are `base-vega`, `base-maia`, `base-lyra`, `base-mira`, `base-luma`, `base-sera`, `base-rhea`). There is no separate `base` field in the schema. `style` cannot be changed after init. Follow the manual page: install Tailwind via `@tailwindcss/vite`, `npm i shadcn class-variance-authority cn lucide-react tw-animate-css @base-ui/react`, set up the `@/*` alias, paste the manual-install CSS (`@import "tailwindcss"; @import "tw-animate-css"; @import "shadcn/tailwind.css";` plus tokens), write `lib/utils.ts` as `export { cn } from "cn"`, and write the `components.json` shown in the evidence section. The manual page's dependency list does not include `@base-ui/react`; the `base-nova` button imports `@base-ui/react/button`, and `shadcn add` should install it as a registry dependency, but add it explicitly if you want it present from day one (inference, verify on first `shadcn add button`). Add `isolation: isolate` to the app root as the Base UI quick-start requires.
- **(b) Fonts.** Self-host with Fontsource, not Google Fonts. Import only subset files: `@fontsource/ibm-plex-mono/latin-400.css`, `latin-500.css`, `latin-700.css` (about 15 KB each as woff2) and `@fontsource/ibm-plex-sans-thai/thai-400.css`, `thai-500.css`, `thai-700.css` (about 11 KB each). Total about 80 KB for 3 weights of each, no italics. Stack: `"IBM Plex Mono", "IBM Plex Sans Thai", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`, set as both `--font-sans` and `--font-mono` in Tailwind `@theme`. Plex Mono has no Thai subset in Fontsource, and the Thai file declares a Thai-only `unicode-range`, so the browser uses Plex Mono for Latin and falls through to Plex Sans Thai only for Thai code points. Plex Sans Thai (loopless) vs Thai Looped is an aesthetic call; Looped costs about 2 KB more per weight. Thai glyphs are proportional, so any monospace column alignment will only hold for Latin and digits (inference).
- **(c) i18n.** Hand-rolled typed dictionary plus a small React context, not a library. Two languages, no plurals-in-Thai, and `Intl.NumberFormat` / `Intl.DateTimeFormat` are built in. Measured cost of the alternative: `i18next` alone is about 17 KB gzipped, before `react-i18next`. Use `th-TH-u-ca-gregory` when formatting dates if Gregorian years are wanted, because Thai defaults to the Buddhist calendar (year + 543). Store the choice in `localStorage`, default `en`, and set `document.documentElement.lang`.
- **(d) PWA.** `vite-plugin-pwa` 2.0.0 with `strategies: 'injectManifest'` (needed for a custom `fetch` handler for Share Target POST), `registerType: 'prompt'` (also the plugin default), a React `useRegisterSW` reload prompt, and manifest entries for `file_handlers`, `launch_handler`, and `share_target`. Add `woff2` to the precache glob or fonts will not work offline. Register a `launchQueue` consumer on the main thread. Support is Chromium-only (details and table below), so treat OS-open and share-target as progressive enhancement and keep an in-page file picker and drag-and-drop as the primary path.
- **(e) GitHub Pages.** `base: '/f1t/'`, the Vite sample workflow with the five official actions, repo Settings, Pages, Source = GitHub Actions. Avoid client routing entirely if the app is a single dashboard. If routes are needed, use hash routing: it needs no 404 fallback. The plugin derives manifest `scope` and `start_url` from `base`, and a service worker at `/f1t/sw.js` gets scope `/f1t/` by default.
- **(f) Theme.** Use shadcn's own Vite `ThemeProvider` (class `dark` on `<html>`, `localStorage` key `theme`, values `light | dark | system`) and add a tiny inline script in `index.html` `<head>` that applies the class before first paint, because the provider only applies it in a `useEffect`. Add two `theme-color` meta tags with `media="(prefers-color-scheme: ...)"` for the PWA title bar (inference; standard HTML).

### Surprises and open questions for the map

1. **TypeScript 7 is current and removes `baseUrl`.** `create-vite` 9.4.2 scaffolds `typescript ~7.1.2` with `oxlint`. The shadcn docs' Vite guide still shows `baseUrl` + `paths`; that fails on TS 7 (TS5102). shadcn's own `vite-app` template uses `typescript ~6.0.2` and `paths` only (no `baseUrl`). `typescript-eslint` 8.77.0 declares peer `typescript <6.1.0`, so ESLint with type-aware rules means TS 6. Decision for the map: oxlint + TS 7, or ESLint + TS 6.
2. **shadcn's `cn` is now an npm package.** The manual-install page installs `cn` and `lib/utils.ts` is a one-line re-export. Older tutorials with `clsx` + `tailwind-merge` are stale.
3. **Fonts are not precached by default.** vite-plugin-pwa's default `globPatterns` is `**/*.{js,css,html}`; Fontsource woff2 files land in `dist/assets` and are silently excluded, so Plex would be missing offline until fetched online once. This is a likely offline-PWA bug if not handled.
4. **Share Target and File Handling are Chromium-desktop (and Android for share) only.** Firefox and Safari support neither. Also, file handling is desktop-only per Chrome's docs, and requires installation. Needs a decision on how much of the "open .fit from OS" story the map promises.
5. **MIME type for `.fit` is unverified.** No source consulted defines a MIME type for FIT. Chrome and MDN recommend listing extensions; I suggest `{"application/octet-stream": [".fit"]}` but this needs a real-device test (Windows Explorer "Open with", Android share sheet).
6. **Same-origin sharing.** Every project under `pwn233.github.io` shares one origin, so `localStorage`, IndexedDB, and Cache Storage names can collide with other repos. Prefix all keys with `f1t:` (inference from the same-origin rule; the SW scope itself is limited to `/f1t/`).
7. **`vite-plugin-pwa` manifest typings** include `file_handlers` with only `action` and `accept` (no `launch_type`) in `src/types.ts` on `main`; adding `launch_type` may need a cast. `share_target` has a `ShareTargetFiles` type in the same file.

---

## Evidence

### (a) shadcn/ui with Base UI, Vite, React, Tailwind

**How Base UI is chosen.**
- "Starting today, Base UI is the default component library in shadcn/ui" (changelog, 2026-07-02). `npx shadcn init -b radix` keeps Radix. Radix is not deprecated. Source: [shadcn changelog: Base UI as the Default](https://raw.githubusercontent.com/shadcn-ui/ui/main/apps/v4/content/docs/changelog/2026-07-base-ui-default.mdx).
- `shadcn init` options: `-t, --template <template>` (next, vite, start, react-router, laravel, astro), `-b, --base <base>` (base, radix, aria), `-p, --preset`. Source: [shadcn CLI docs](https://raw.githubusercontent.com/shadcn-ui/ui/main/apps/v4/content/docs/(root)/cli.mdx). `--base` was introduced in CLI v4 (2026-03-06): [CLI v4 changelog](https://raw.githubusercontent.com/shadcn-ui/ui/main/apps/v4/content/docs/changelog/2026-03-cli-v4.mdx).
- In `components.json` the library is encoded in the `style` string. The published JSON Schema's `style` enum lists `base-vega, base-nova, base-maia, base-lyra, base-mira, base-luma, base-sera, base-rhea` (Base UI), the same eight under `radix-`, `aria-`, `ui-sdk-`, plus legacy `default` and `new-york`. Source: [ui.shadcn.com/schema.json](https://ui.shadcn.com/schema.json). The schema's top-level keys are `style, tailwind, rsc, tsx, iconLibrary, aliases, menuColor, menuAccent, rtl, registries`; there is no `base` key.
- Confirmed by the registry payload: `https://ui.shadcn.com/r/styles/base-nova/button.json` starts with `import { Button as ButtonPrimitive } from "@base-ui/react/button"` and `import { cn } from "cn"`, and declares dependency `cn`.
- `asChild` becomes `render` under Base UI ("Mechanical things get fixed everywhere (`asChild` is now `render`)", same changelog). Note shadcn's Vite dark-mode doc example for the mode toggle still uses `asChild` ([dark-mode/vite.mdx](https://raw.githubusercontent.com/shadcn-ui/ui/main/apps/v4/content/docs/dark-mode/vite.mdx)), which is the Radix form; with `base-nova` use `render`.
- The `components.json` docs page still documents only `style: "new-york"` and does not mention `base-*` values ([components-json.mdx](https://raw.githubusercontent.com/shadcn-ui/ui/main/apps/v4/content/docs/(root)/components-json.mdx)); the manual-install page and the schema are the authoritative sources for `base-nova`.

**Manual installation (verbatim structure from the docs).** Source: [installation/manual.mdx](https://raw.githubusercontent.com/shadcn-ui/ui/main/apps/v4/content/docs/installation/manual.mdx).
1. Install Tailwind CSS per its own guide.
2. `npm install shadcn class-variance-authority cn lucide-react tw-animate-css`
3. Aliases: either `tsconfig` `paths` (`"@/*": ["./*"]` on that page; the Vite install and `components.json` pages use `./src/*`) or `package.json#imports` with `moduleResolution: bundler` and `resolvePackageJsonImports: true`.
4. Styles in `src/styles/globals.css`: `@import "tailwindcss"; @import "tw-animate-css"; @import "shadcn/tailwind.css"; @custom-variant dark (&:is(.dark *));`, then `@theme inline { --color-*: var(--*); --radius-sm..4xl: calc(var(--radius) * ...) }`, `:root { --radius: 0.625rem; oklch tokens }`, `.dark { ... }`, and `@layer base { * { @apply border-border outline-ring/50; } body { @apply bg-background text-foreground; } }`. Copy the full token block from the page.
5. `lib/utils.ts`: `export { cn } from "cn"`.
6. `components.json`:

```json
{
  "$schema": "https://ui.shadcn.com/schema.json",
  "style": "base-nova",
  "rsc": false,
  "tsx": true,
  "tailwind": {
    "config": "",
    "css": "src/styles/globals.css",
    "baseColor": "neutral",
    "cssVariables": true,
    "prefix": ""
  },
  "aliases": {
    "components": "@/components",
    "utils": "@/lib/utils",
    "ui": "@/components/ui",
    "lib": "@/lib",
    "hooks": "@/hooks"
  },
  "iconLibrary": "lucide"
}
```

- `style`, `tailwind.baseColor`, and `tailwind.cssVariables` cannot be changed after initialization; `tailwind.config` is blank for Tailwind v4; `baseColor` choices: neutral, stone, zinc, mauve, olive, mist, taupe. Source: components-json.mdx above.
- Base UI quick start: package `@base-ui/react` (single tree-shakable package); add `isolation: isolate` to the app root so popups form their own stacking context; on iOS 26+ Safari backdrops need `position: absolute` and `body { position: relative }` after scrolling. Source: [base-ui.com quick start](https://base-ui.com/react/overview/quick-start). The npm peer range for `@base-ui/react` 1.10.0 is `react ^17 || ^18 || ^19`, so React 19.3.1 is fine. Source: [npm registry](https://registry.npmjs.org/@base-ui/react/latest).
- If following the CLI instead: `npx shadcn@latest init -t vite -b base` (flags from the CLI docs). The CLI-generated Vite template is `templates/vite-app` in the shadcn repo: Vite `^8`, `@vitejs/plugin-react ^6`, Tailwind `^4`, React `^19.3.1`, `typescript ~6.0.2`, alias `@` to `./src`, ESLint 10 ([package.json](https://raw.githubusercontent.com/shadcn-ui/ui/main/templates/vite-app/package.json), [vite.config.ts](https://raw.githubusercontent.com/shadcn-ui/ui/main/templates/vite-app/vite.config.ts)).

**Vite / React / Tailwind versions and compatibility.**
- Vite docs list v8.4.6, built with Rolldown, Node 20.19+ or 22.12+; default build target Chrome 111, Edge 111, Firefox 114, Safari 16.4. Source: [vite.dev/guide](https://vite.dev/guide/), [vite.dev/guide/build](https://vite.dev/guide/build.html).
- `@vitejs/plugin-react` 6.4.0 requires `vite ^8.0.0`; `@tailwindcss/vite` 4.3.5 accepts `vite ^5.2 || ^6 || ^7 || ^8`; `vite-plugin-pwa` 2.0.0 accepts up to `vite ^8`. Source: npm registry `latest` documents for each package. Vite 8 support was added to vite-plugin-pwa in 1.3.0 (2026-05-05): [release notes](https://github.com/vite-pwa/vite-plugin-pwa/releases).
- Tailwind with Vite: `npm install tailwindcss @tailwindcss/vite`, add `tailwindcss()` to `plugins`, `@import "tailwindcss";` in CSS. Source: [tailwindcss.com/docs/installation/using-vite](https://tailwindcss.com/docs/installation/using-vite).
- `create-vite` 9.4.2 `template-react-ts`: React `^19.3.1`, `typescript ~7.1.2`, `vite ^8.4.5`, `@vitejs/plugin-react ^6.3.1`, `oxlint`, `tsc -b && vite build`, tsconfig with `moduleResolution: bundler`. Source: [template package.json](https://raw.githubusercontent.com/vitejs/vite/main/packages/create-vite/template-react-ts/package.json), [tsconfig.app.json](https://raw.githubusercontent.com/vitejs/vite/main/packages/create-vite/template-react-ts/tsconfig.app.json). Scaffold: `npm create vite@latest f1t -- --template react-ts`.
- **TypeScript caveat.** TS 7.0 (released 2026-07-08) states "baseUrl is no longer supported, and paths can be updated to be relative to the project root", sets `strict: true` by default, `types` defaults to `[]`, `rootDir` defaults to `./`. Source: [Announcing TypeScript 7.0](https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/). The shadcn Vite page still says to add `baseUrl: "."`; on TS 7 use only `"paths": { "@/*": ["./src/*"] }`. `typescript-eslint` 8.77.0 peer range is `typescript >=4.8.4 <6.1.0` ([npm](https://registry.npmjs.org/typescript-eslint/latest)).

### (b) Fonts

- **Plex Mono has no Thai.** Fontsource's metadata for `ibm-plex-mono` lists subsets `cyrillic, cyrillic-ext, extra, latin, latin-ext, symbols2, vietnamese`, weights 100 to 700, normal and italic, static only (no variable package; `@fontsource-variable/ibm-plex-mono` returns 404 on npm), OFL-1.1. Source: [api.fontsource.org/v1/fonts/ibm-plex-mono](https://api.fontsource.org/v1/fonts/ibm-plex-mono). The IBM Plex repo README lists Mono, Sans Thai, and Sans Thai Looped as separate families and names Thai only under Sans ([github.com/IBM/plex](https://github.com/IBM/plex)).
- **Thai candidates.** `ibm-plex-sans-thai` and `ibm-plex-sans-thai-looped` both have a `thai` subset, weights 100 to 700, static only, OFL-1.1 (Fontsource API). Across the whole Fontsource catalogue, the only monospace-category fonts with a Thai subset are `matrix-mono` and `sergamon` (weight 400 only; I did not assess their design), so there is no practical true-monospace Thai option (Fontsource API list query, 2026-12-27). Other Thai sans fonts with Latin that could pair: Noto Sans Thai (variable, weights 100 to 900), Prompt, Kanit, Sarabun, Anuphan, IBM Plex family being the closest match to the stated Plex design.
- **Sizes (woff2, from jsDelivr package listing).** `@fontsource/ibm-plex-mono@6.0.1`: `latin-400` 14,672 B, `latin-500` 15,120 B, `latin-600` 15,912 B, `latin-700` 15,088 B, `latin-ext-400` 12,112 B, `latin-400-italic` 16,400 B. `@fontsource/ibm-plex-sans-thai@6.0.0`: `thai-400` 11,232 B, `thai-500` 11,172 B, `thai-600` 11,328 B, `thai-700` 11,404 B. `@fontsource/ibm-plex-sans-thai-looped@6.0.0`: `thai-400` 13,168 B, `thai-500` 13,572 B, `thai-700` 13,612 B. Source: [data.jsdelivr.com package listings](https://data.jsdelivr.com/v1/package/npm/@fontsource/ibm-plex-mono@6.0.1/flat).
- **Import paths.** Fontsource docs show `import "@fontsource/open-sans/300.css"` (weight imports) and say the generated CSS uses `unicode-range` so the browser downloads only needed character sets ([fontsource install docs](https://fontsource.org/docs/getting-started/install)). The weight-only import (`400.css`) declares every subset (cyrillic, cyrillic-ext, latin-ext, ...) as separate `@font-face` rules, observed in `https://cdn.jsdelivr.net/npm/@fontsource/ibm-plex-mono@6.0.1/400.css`. With a bundler each referenced woff2 is emitted into `dist`, and with precache they would all be cached. Subset-specific files exist: `latin-400.css` (declares only the latin file, `font-display: swap`) in the mono package, and `thai-400.css` in the Thai package, whose `unicode-range` is `U+0, U+D, U+20, U+A0, U+2BC, U+2D7, U+303, U+331, U+E01-E3A, U+E3F-E5B, U+200B-200D, U+25CC`.
- **Self-host vs Google Fonts.** Fontsource: self-hosting avoids sending requests to a third party, can save a DNS lookup and connection, and "Self-hosted fonts can work offline when your app caches the font files and stylesheets" ([introduction](https://fontsource.org/docs/getting-started/introduction)). Google Fonts would need runtime caching of cross-origin responses; the vite-pwa docs show `runtimeCaching` as the mechanism for external CDN fonts ([generate-sw docs](https://vite-pwa-org.netlify.app/workbox/generate-sw.html)), which adds a first-visit-online requirement and opaque-response handling. Tailwind notes a Google Fonts `@import` must be at the very top of the CSS file ([font-family docs](https://tailwindcss.com/docs/font-family)). Recommendation is self-host.
- **Tailwind wiring.** Fonts are set with `--font-sans` / `--font-mono` in `@theme` ([tailwindcss.com/docs/font-family](https://tailwindcss.com/docs/font-family)); that page's example uses those variable names, but its text does not explicitly say overriding the built-ins is supported, so confirm in the first build. With shadcn's `@theme inline` block, add the font variables in the same CSS file.

### (c) i18n options

- Measured by downloading the minified ESM from jsDelivr (`/npm/<pkg>@<ver>/+esm`) and gzipping on 2026-12-27. Only `i18next` is a faithful standalone number (its bundle is self-contained). The other bundles leave their dependencies as separate imports, so their figures understate real cost: `i18next` 27.2.17 about 53.7 KB min / 17.5 KB gz; `react-i18next` 18.0.5 about 23 KB min / 9.2 KB gz (excluding `i18next`); `react-intl` 13.0.0 about 7 KB / 2.8 KB gz entry only (pulls `@formatjs/*`); `@lingui/core` 6.13.0 about 2.8 KB gz and `@lingui/react` 6.13.0 about 1.7 KB gz (needs a build-time macro/compile step); `use-intl` about 3.5 KB gz entry only. Treat as order of magnitude.
- Peer ranges: `react-i18next` needs `react >=18`, `i18next >=27.0.1`; `react-intl` needs `react >=18` (npm registry `latest` documents).
- i18next's getting-started shows plain `init({ lng, resources })`, and says a language detector is an optional plugin; it makes no bundle-size claim ([i18next getting started](https://www.i18next.com/overview/getting-started)).
- Hand-rolled option (recommended given only EN and TH, no plural rules needed in Thai, strings known at build time): `const dict = { en: {...}, th: {...} } as const`, derive the key type from `typeof dict.en`, make `th` satisfy that shape (compile error on missing keys), expose `useT()` via context, persist the locale in `localStorage`. Cost is a few hundred bytes. This is an engineering judgement, not a sourced claim.
- Dates: `Intl.DateTimeFormat` accepts Unicode calendar extensions such as `"ja-JP-u-ca-japanese"` ([MDN](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/DateTimeFormat)). That Thai defaults to the Buddhist calendar (2026 shown as 2569) and `th-TH-u-ca-gregory` or `calendar: "gregory"` forces Gregorian is reported by multiple GitHub issues/PRs, not by MDN or ECMA-402 text I could fetch (for example [rafelo#2239](https://github.com/yutna/rafelo/issues/2239)); also note one report that some runtimes do not default to Buddhist. Verify with `resolvedOptions().calendar` in implementation.

### (d) PWA

**vite-plugin-pwa.**
- Install: `npm i -D vite-plugin-pwa`; minimal config `VitePWA({ registerType: 'autoUpdate' })` generates manifest, service worker and registration ([guide](https://vite-pwa-org.netlify.app/guide/)). Source defaults on `main` (`src/options.ts`): `registerType = 'prompt'`, `filename = 'sw.js'`, `strategies = 'generateSW'`, `cleanupOutdatedCaches: true`, `navigateFallback: 'index.html'`, manifest `start_url` = resolved base, `scope` = base, `display: 'standalone'` ([options.ts](https://raw.githubusercontent.com/vite-pwa/vite-plugin-pwa/main/src/options.ts)).
- v2.0.0 (2026-10-03) requires Node 20.19.0 or above ([README](https://github.com/vite-pwa/vite-plugin-pwa#-install), [release](https://github.com/vite-pwa/vite-plugin-pwa/releases)); its only enhancement is allowing `@vite-pwa/assets-generator ^2.0.0`.
- Installability minimums: 192x192 and 512x512 icons (separate `any` and `maskable` entries recommended), viewport, title, description, `theme-color`, apple-touch-icon, HTTPS ([minimal requirements](https://vite-pwa-org.netlify.app/guide/pwa-minimal-requirements.html)).
- React prompt hook: `import { useRegisterSW } from 'virtual:pwa-register/react'` returns `offlineReady`, `needRefresh` (state tuples) and `updateServiceWorker`; add `"types": ["vite-plugin-pwa/react"]` to tsconfig ([React guide](https://vite-pwa-org.netlify.app/frameworks/react.html)).
- **Precache gotcha.** Default `globPatterns` is `**/*.{js,css,html}`; fonts are not precached unless added to `globPatterns` (build output) or `includeAssets` (public folder). Setting `globPatterns` replaces the default, so list everything: `['**/*.{js,css,html,woff2,svg,png,ico,webmanifest}']` ([static assets](https://vite-pwa-org.netlify.app/guide/static-assets.html)). The same applies under `injectManifest.globPatterns`.
- **injectManifest** (custom SW): `strategies: 'injectManifest'`, `srcDir: 'src'`, `filename: 'sw.ts'`; the SW must call `precacheAndRoute(self.__WB_MANIFEST)` and should call `cleanupOutdatedCaches()`; for prompt-update flow add a `message` listener that calls `self.skipWaiting()` on a `SKIP_WAITING` message ([inject-manifest](https://vite-pwa-org.netlify.app/guide/inject-manifest.html)). The docs page does not mention launch handling or share target, so the need for injectManifest comes from the Share Target requirement below, not from that page.
- Dev: `devOptions: { enabled: true }`; in dev the PWA is not registered, only the SW logic; test installability on a production build via `vite preview` ([development](https://vite-pwa-org.netlify.app/guide/development.html)).

**Install prompt.** `beforeinstallprompt` is Chromium-only (Chrome 44, Samsung Internet 5; Firefox and Safari false), marked experimental and non-standard-track in MDN browser-compat-data ([api/BeforeInstallPromptEvent.json](https://raw.githubusercontent.com/mdn/browser-compat-data/main/api/BeforeInstallPromptEvent.json)). Plan: capture the event, show a custom Install button, and on other browsers rely on the browser's own install UI (Safari "Add to Dock/Home Screen"). Service workers themselves are supported in Chrome 40, Edge 17, Firefox 44, Safari 11.1 (BCD `ServiceWorkerContainer`).

**File Handling API (open `.fit` from the OS).**
- Manifest `file_handlers`: array of `{ action, accept }` where `action` must be within the PWA scope and `accept` maps MIME type to extension arrays; the PWA must be installed, the browser registers handlers with the OS at install; the app then reads files on the main thread through `window.launchQueue.setConsumer(({ files }) => ...)` where `files` are `FileSystemFileHandle`s ([MDN file_handlers](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Manifest/Reference/file_handlers)).
- Chrome docs: supported in Chrome and Edge 102, not Firefox or Safari; "currently limited to desktop operating systems"; the user gets a permission prompt on first open (embargoed after three ignored prompts); changing `file_handlers` resets the permission; the spec advises against claiming widely used extensions like `.json`, custom extensions are preferred; feature-detect with `'launchQueue' in window && 'files' in LaunchParams.prototype` ([Chrome for Developers](https://developer.chrome.com/docs/capabilities/web-apis/file-handling)).
- BCD: `file_handlers` Chrome 102, Chrome Android false, Firefox false, Safari false, experimental ([manifests/webapp/file_handlers.json](https://raw.githubusercontent.com/mdn/browser-compat-data/main/manifests/webapp/file_handlers.json)); `LaunchQueue` same ([api/LaunchQueue.json](https://raw.githubusercontent.com/mdn/browser-compat-data/main/api/LaunchQueue.json)); `launch_handler` Chrome 110, no Firefox/Safari ([launch_handler.json](https://raw.githubusercontent.com/mdn/browser-compat-data/main/manifests/webapp/launch_handler.json)).
- `launch_handler.client_mode` values: `auto`, `focus-existing`, `navigate-existing`, `navigate-new`. Use `focus-existing` so a second `.fit` double-click goes to the already-open window's launch queue ([MDN Launch Handler API](https://developer.mozilla.org/en-US/docs/Web/API/Launch_Handler_API)).
- Suggested manifest (types in vite-plugin-pwa `ManifestOptions` cover `file_handlers` with `action` and `accept` only; `launch_type` is not in the type, so a cast may be needed):

```ts
manifest: {
  id: '/f1t/',
  name: 'f1t', short_name: 'f1t',
  start_url: '/f1t/', scope: '/f1t/', display: 'standalone',
  file_handlers: [{ action: '/f1t/', accept: { 'application/octet-stream': ['.fit'] } }],
  launch_handler: { client_mode: 'focus-existing' },
  share_target: {
    action: '/f1t/share-target', method: 'POST', enctype: 'multipart/form-data',
    params: { files: [{ name: 'file', accept: ['application/octet-stream', '.fit'] }] },
  },
}
```

  (The plugin fills `start_url` and `scope` from `base` automatically.)

**Web Share Target.**
- Files require `method: "POST"`, `enctype: "multipart/form-data"`, and `params.files` entries with `name` and `accept` (MIME types or extensions; list both because OSes differ) ([MDN share_target](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Manifest/Reference/share_target)).
- Chrome docs: the foreground page cannot read POST data, so a service worker `fetch` listener must catch the POST to the action URL, read `formData()`, stash the file (Cache or IndexedDB, or `postMessage` to a client) and return a redirect; Android Chrome 76+, desktop Chrome 89+; the app must be installed ([Chrome for Developers](https://developer.chrome.com/docs/capabilities/web-apis/web-share-target)).
- BCD: `share_target` Chrome 89, Chrome Android 76, Firefox false, Safari false, experimental ([share_target.json](https://raw.githubusercontent.com/mdn/browser-compat-data/main/manifests/webapp/share_target.json)).
- Because the SW must handle a POST, a hand-written SW (`injectManifest`) is the straightforward route (inference; `generateSW` has `importScripts` as an alternative that I did not verify).

### (e) GitHub Pages deploy

- Vite docs: for `https://<USERNAME>.github.io/<REPO>/` set `base: '/<REPO>/'`, so `base: '/f1t/'`; then Settings, Pages, Source = GitHub Actions ([vite.dev static deploy](https://vite.dev/guide/static-deploy.html)). Use `import.meta.env.BASE_URL` for runtime-built URLs ([build guide](https://vite.dev/guide/build.html)).
- Official workflow (Vite repo `static-deploy-github-pages.yaml`, pinned to SHAs): `permissions: contents: read, pages: write, id-token: write`; `concurrency: group: pages, cancel-in-progress: true`; job env `github-pages`; steps `actions/checkout@v7.0.1`, `actions/setup-node@v7.2.0` (`node-version: lts/*`, `cache: npm`), `npm ci`, `npm run build`, `actions/configure-pages@v6.0.0`, `actions/upload-pages-artifact@v5.0.1` (`path: ./dist`), `actions/deploy-pages@v5.0.1` ([workflow file](https://raw.githubusercontent.com/vitejs/vite/main/docs/guide/static-deploy-github-pages.yaml)). Latest releases confirmed via the GitHub releases API: checkout v7.0.1 (2026-07-20), setup-node v7.2.0 (2026-12-02), configure-pages v6.0.0 (2026-03-25), deploy-pages v5.0.1 (2026-09-01), upload-pages-artifact v5.0.1 (2026-12-17). GitHub's docs: deploy step is skipped on pull request runs; the `github-pages` environment is auto-created ([GitHub Docs](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)).
- Routing. GitHub's custom-404 page says you add a `404.html` to the publishing source to show a custom page for nonexistent paths; it does not document status codes or SPA fallback behaviour ([GitHub Docs](https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-custom-404-page-for-your-github-pages-site)). A path-based router therefore needs the unofficial 404.html redirect trick and shows real 404 responses on deep links. Options: (1) no router; (2) hash routing (`#/path`) which never hits the server. Once the PWA service worker is active, `navigateFallback: 'index.html'` (plugin default) serves the app shell for any in-scope navigation, but the first uncached deep-link visit still goes to GitHub's server. File-handler and share-target `action` URLs are best set to `/f1t/` (and a SW-intercepted `/f1t/share-target`) so no server-side route is needed.
- Service-worker scope: the plugin sets manifest `scope` from `base` and registers `sw.js` under the base path (`scope = options.scope || basePath` in `options.ts`), so SW at `/f1t/sw.js` controls `/f1t/` only; no `Service-Worker-Allowed` header should be needed because the scope is not being widened (inference; GitHub Pages does not let you set custom headers, which I did not find a doc page for). The `file_handlers` `action` must be inside the manifest scope (MDN), so `/f1t/...` is valid.

### (f) Theme: auto, light, dark

- shadcn's current Vite template ships `src/components/theme-provider.tsx` with `type Theme = "dark" | "light" | "system"`, `storageKey = "theme"` in `localStorage`, `defaultTheme = "system"`, applies `light` or `dark` class on `document.documentElement` inside a `useEffect`, listens to `prefers-color-scheme` changes while in `system` mode, syncs across tabs through the `storage` event, disables CSS transitions during switches (`disableTransitionOnChange`), and has a "d" hotkey to toggle ([templates/vite-app theme-provider.tsx](https://raw.githubusercontent.com/shadcn-ui/ui/main/templates/vite-app/src/components/theme-provider.tsx)). The older docs version stores under `vite-ui-theme` ([dark-mode/vite.mdx](https://raw.githubusercontent.com/shadcn-ui/ui/main/apps/v4/content/docs/dark-mode/vite.mdx)).
- The CSS side is `@custom-variant dark (&:is(.dark *));` plus `:root` and `.dark` token blocks (manual install page).
- **Flash of wrong theme.** The template's `index.html` has no pre-paint script ([index.html](https://raw.githubusercontent.com/shadcn-ui/ui/main/templates/vite-app/index.html)), and the class is added in `useEffect`, after React mounts. A dark-mode user can therefore see the light `:root` tokens before the effect runs (inference from the code). Fix by adding an inline script before the CSS in `index.html`, matching the provider's key and values:

```html
<script>
  (function () {
    try {
      var t = localStorage.getItem('theme');
      var dark = t === 'dark' || ((t === null || t === 'system') && matchMedia('(prefers-color-scheme: dark)').matches);
      document.documentElement.classList.add(dark ? 'dark' : 'light');
    } catch (e) {}
  })();
</script>
```

  The provider later removes and re-adds the class, so the two stay consistent. Consider `<meta name="color-scheme" content="light dark">` and `theme-color` metas with `media` queries for the installed-app title bar.
- The mode toggle in the docs uses `DropdownMenuTrigger asChild`; with `base-nova` use the `render` prop instead.
