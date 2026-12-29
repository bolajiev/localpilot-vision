# LocalPilot Vision — App UI Studio

A full editable canvas for the **LocalPilot Vision Android app and desktop app UI**. It is not a marketing site: the studio renders the actual app screens and desktop windows in the Daylights Optics language so you can rewrite copy, remove/restore components, preview the result and export a clean PNG + JSON handoff.

**Live editor:** <https://localpilot-vision-studio.vercel.app> — the Vercel project was repurposed and now serves this App UI Studio (the earlier marketing pages are gone).  
**Local:** `npm run dev:studio` → <http://localhost:5174>

```bash
# development (local Vite server on port 5174)
npm run dev:studio

# production build (output: apps/studio/dist)
npm run build -w @aura/studio

# preview the production build
npm run preview -w @aura/studio
```

The studio lives in `apps/studio/` (React + Vite + `html-to-image`). Fonts (Bricolage Grotesque, Instrument Sans) and sample app images are bundled locally. No backend, account or network service is used; edits autosave in this browser's `localStorage` under `lp-app-ui-studio-v1`.

## Screens you can edit

### Android app (6 screens, 390px wide)

| Screen | What is on it |
| --- | --- |
| **Home** | Viewfinder home: brand header + local status, tagline and heading, dark viewfinder stage with aperture/reticle, orange **Take photo** shutter bar, **Choose from library**, **Screen orb** row, **Desktop link** row, privacy seal, bottom tabs |
| **Welcome** | First-run welcome: brand row, optical signet panel, headline, intro copy, **Start with a photo** button, privacy note |
| **Observation sheet** | Session result: header, pinned evidence print, `You asked` question block, answer with `Kept local` seal, Copy/Share/Edit actions, follow-up button, footer note |
| **Screen orb** | Floating Daylight lens over another app + dim + native bottom result sheet with answer, Copy, **Open in LocalPilot**, `Kept on this phone` |
| **History** | Contact sheet of four observation frames with pin/index, title, snippet, meta and bottom tabs |
| **Settings** | On-device AI, Screen orb, Devices & sync, local storage readout, App updates, About and bottom tabs |

### Desktop app (7 screens, 1280px wide)

| Screen | What is on it |
| --- | --- |
| **Assistant** | Full desktop window: rail (brand, New capture, Workspace nav, Connections, local seal + model), top bar, hero copy, dark Screen scan stage, capture action row, Screen orb / Phone link / Local model status rows |
| **Capture intake** | New observation header, pinned evidence print + capture context, question form and actions (**Attach image**, **Observe again**, **Change window**, **Discard**, **Analyze capture**) |
| **Observation sheet** | Session header with **Send to phone** / **Sync now**, evidence print + share, question, answer with local seal/model meta, actions, follow-up footer |
| **Contact sheet** | History list (4 frames) beside the selected observation workspace with evidence, question, answer, actions and follow-up footer |
| **Field notes** | Floating overlay over another app: dimmed backdrop, Daylight orb, paper Field notes card with pinned proof, question, answer, local meta/actions and follow-up composer |
| **Night Optics** | The Assistant window in the Night Optics palette |
| **Settings** | Settings & diagnostics modal over the dimmed shell: header, nav, Active model, Model cache, Runtime status, footer |

Every screen uses the same real Daylights tokens and bundled fonts as the app: paper `#F7F7F2`, ink `#0C0D0F`, signal orange `#FF4D00` (capture), cobalt `#2447F5` (understanding/local trust), Bricolage Grotesque display and Instrument Sans UI.

## Editing

- **Rewrite any text in place.** Click any text on the app canvas and type. `Enter` commits single-line labels; `Esc` cancels; paragraphs keep line breaks and commit on blur or `Ctrl/Cmd + Enter`. Paste is stripped to plain text.
- **Remove / restore components.** Hover a component on the canvas → red × at its top-right. Or use **Components on this screen** in the sidebar with the eye toggle. Removed components are not deleted — restore one or click **Restore all components**. The sidebar count shows visible/total.
- **Switch screens.** Sidebar lists **Android app** (6) and **Desktop app** (7). Click any screen to edit it.
- **Preview.** Hides the sidebar, hover outlines and remove controls; the screen fills the workspace with a small floating bar to return to **Edit** or **Download PNG**.
- **PNG export.** Exports the clean current screen without any studio controls. Android: 390 CSS px at 3× pixel ratio (1170px wide; full height). Desktop: 1280 CSS px at 1.5× (1920 × 1290). Files: `localpilot-android-<screen>.png` / `localpilot-desktop-<screen>.png`.
- **JSON export / Import.** Downloads the complete editable state (`format: "localpilot-app-ui-studio"`, `activeScreenId`, `state` with all screen text/hidden maps). Import restores an earlier round from a JSON file.
- **Copy brief.** Copies a markdown summary of the current screen: platform, screen name, every component marked `[visible]`/`[REMOVED]`, and all edited copy keys/values.
- **Reset.** Restores all 13 screens to the original app UI copy/components (asks for confirmation).

**Suggested loop:** edit → **Download PNG** + **JSON** (optionally **Copy brief**) → send them back with a note like “Home: remove Screen orb row, shorten the heading” → the change is applied to the studio defaults and app source.

## Hosting

- **Project:** `localpilot-vision-studio` (team `bolaji7773s-projects`) · <https://localpilot-vision-studio.vercel.app>
- **Root directory:** `apps/studio` — self-contained assets in `apps/studio/src/assets/{img,fonts}`, `apps/studio/tsconfig.json`, `apps/studio/vercel.json` (Vite, `npm run build`, `dist`) and `apps/studio/.vercelignore`.
- **Manual deploy:** `cd apps/studio && vercel deploy --prod --yes --project localpilot-vision-studio` (Vercel CLI 69.4.0, authenticated as `bolaji7773` on this server). Git auto-deploy is not connected.
- **Hosted verification (29 Dec 2026):** production URL returned HTTP 200 with title `LocalPilot Vision — App UI Studio`; Playwright confirmed 13 screens, Field notes orb present, inline edit, and PNG export (`localpilot-desktop-assistant.png`, 1920×1290) with zero console errors. The old marketing pages are no longer served.
- Dev server used on this turn: `npm run dev:studio -- --host 0.0.0.0` on port 5174.

## Honest limits

- This is an **editable design canvas** of the app/desktop UI screens and windows. It does not rebuild the Android APK, publish OTA, rebuild the desktop app or change live app behaviour. The HTML/CSS screens mirror the Daylights UI for review/edit/export; applying changes to the real app still needs source edits and verification.
- Android native orb/result-sheet colours and the new app icon are source-only until a future APK build; the Android preview OTA is JS-only. Desktop Daylights Optics is source-built here but not released publicly yet (`desktop-v0.1.1` remains the previous UI). The studio does not imply otherwise.
- Text editing, component hide/restore and screen switching are supported. Adding brand-new components, drag-to-reorder, undo history, custom colours or multi-user collaboration are not in this version.
- PNG export uses `html-to-image` against the DOM; if an image/font fails to inline, retry or reload. All assets are local/same-origin.
- The screen examples use sample app content (receipt, plant, care label, sync dialog) from the Daylights boards so the UI reads like the real app.

## Source map

| Path | Purpose |
| --- | --- |
| `apps/studio/src/screens.ts` | 13 app screen definitions, part lists, default copy, desktop chrome copy, state validation, brief generator |
| `apps/studio/src/components/AppScreens.tsx` | HTML/CSS renderers for all Android + desktop app screens, shared Part/Editable wrappers |
| `apps/studio/src/App.tsx` | Studio shell: sidebar, screen switching, inline edit state, layers, preview, PNG/JSON/brief/import/reset, localStorage |
| `apps/studio/src/components/Editable.tsx` | Click-to-edit primitive (commit on blur, plain-text paste, Esc cancel) |
| `apps/studio/src/components/BrandMark.tsx` | Daylight Sight mark |
| `apps/studio/src/components/Icon.tsx` | App icon set |
| `apps/studio/src/styles.css` | Studio chrome + all Android/desktop app screen styles and export rules |
| `apps/studio/src/assets/{fonts,img}` | Bundled Bricolage Grotesque + Instrument Sans and sample evidence images |
| `tests/app-ui-studio.test.ts` | Screen inventory, chrome copy, validator and brief checks |
| `docs/ui-audit/app-ui-studio/` | Editor and export screenshots |

## Verified

- `npm run lint`, `npm run typecheck`, `npm run test` (Vitest), `npm run build` and `npm run verify` pass.
- `tests/app-ui-studio.test.ts`: 13 screens (6 Android / 7 desktop), unique parts, desktop chrome copy, state validator, change brief.
- Playwright against the running studio (1500×1000): all 13 screens render without console errors or failed requests; inline text edits persist to localStorage; component hide/restore works; **Download PNG** produced `localpilot-android-home.png` (1170×2676) and `localpilot-desktop-assistant.png` (1920×1290); JSON export → import round-trip works; Preview hides controls; zero console errors.
- Production build (`npm run build -w @aura/studio`) succeeds: Vite, fonts + used images bundled, 49 modules.
