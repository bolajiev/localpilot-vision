# LocalPilot Vision — App UI Studio

A full editable canvas for the **LocalPilot Vision Android app and desktop app UI**. It is not a marketing site: the studio renders the app screens and desktop windows so you can rewrite copy, remove/restore components, preview the result and export a clean PNG + JSON handoff.

> **Android app updated (29 Dec 2026):** the real Android app now implements this same dark design (commit `e429f46`) and it was published as a JS-only preview OTA for runtimes `0.1.0`–`0.4.0` (record: `evaluation/outputs/mobile-ota-dark-home.json`). The studio remains the editable canvas; desktop screens are unchanged.

The **Android screens now follow your `LocalPilot Vision Home` project**: 360×760 dark instrument UI, `#0A0B0D` canvas, `#141519` cards, `#24262C` borders, `#F5F5F0` ink, `#8C9BFF` blue icons and `#FF5A14` orange actions. Desktop screens keep the Daylights paper workspace.

**Live editor:** <https://localpilot-vision-studio.vercel.app>  
**Local:** `npm run dev:studio` → <http://localhost:5174>

```bash
# development (local Vite server on port 5174)
npm run dev:studio

# production build (output: apps/studio/dist)
npm run build -w @aura/studio

# preview the production build
npm run preview -w @aura/studio
```

The studio lives in `apps/studio/` (React + Vite + `html-to-image`). Fonts (Bricolage Grotesque, Instrument Sans) and sample app images are bundled locally. No backend, account or network service is used; edits autosave in this browser's `localStorage` under `lp-app-ui-studio-v2`.

## Screens you can edit

### Android app (6 screens, 360 × 760)

| Screen | What is on it |
| --- | --- |
| **Home** | Photo scanner: logo + `LocalPilot Vision` + On-device pill, **Photo scanner** heading, orange **Scan photo** button, **Import from library**, card with **Screen orb** toggle + **Desktop link** row, **Recent scans** dashed empty state, bottom tabs |
| **Chat** | New capture: back / title / more header, captured hand photo, `What this?` bubble, `LocalPilot Vision · On-device` answer, Copy / Share / Edit actions, rounded composer with add, `Ask about this photo` and orange send |
| **History** | `History` heading, **Today** group with bottle `What this` (Waiting for result, `Incomplete · 1h ago`) and hand `New capture`, **Yesterday** group with `What this?`, bottom tabs |
| **Settings** | `Settings` heading, preferences card (**On-device AI** with orange **Set up** pill, **Screen orb**, **Sync sessions** on, **Desktop link**), storage card (`1 Sessions`, `2 Entries`, `1 Photos`, `1.6 MB Used`, **Clear sessions and photos**), **Check for updates**, version line, bottom tabs |
| **Welcome** | First-run welcome in the dark palette: brand row, lens/reticle panel, headline, intro copy, **Start with a photo** button, privacy note |
| **Screen orb** | Floating lens over a dimmed app + dark bottom result sheet with answer, Copy, **Open in LocalPilot**, `Kept on this phone` |

### Desktop app (7 screens, 1280 × 860)

| Screen | What is on it |
| --- | --- |
| **Assistant** | Full desktop window: rail (brand, New capture, Workspace nav, Connections, local seal + model), top bar, hero copy, dark Screen scan stage, capture action row, Screen orb / Phone link / Local model status rows |
| **Capture intake** | New observation header, pinned evidence print + capture context, question form and actions (**Attach image**, **Observe again**, **Change window**, **Discard**, **Analyze capture**) |
| **Observation sheet** | Session header with **Send to phone** / **Sync now**, evidence print + share, question, answer with local seal/model meta, actions, follow-up footer |
| **Contact sheet** | History list (4 frames) beside the selected observation workspace with evidence, question, answer, actions and follow-up footer |
| **Field notes** | Floating overlay over another app: dimmed backdrop, Daylight orb, paper Field notes card with pinned proof, question, answer, local meta/actions and follow-up composer |
| **Night Optics** | The Assistant window in the Night Optics palette |
| **Settings** | Settings & diagnostics modal over the dimmed shell: header, nav, Active model, Model cache, Runtime status, footer |

Android uses the dark instrument tokens above; desktop uses the Daylights tokens: paper `#F7F7F2`, ink `#0C0D0F`, signal orange `#FF4D00`, cobalt `#2447F5`, with the same bundled Bricolage Grotesque display and Instrument Sans UI.

## Editing

- **Rewrite any text in place.** Click any text on the app canvas and type. `Enter` commits single-line labels; `Esc` cancels; paragraphs keep line breaks and commit on blur or `Ctrl/Cmd + Enter`. Paste is stripped to plain text.
- **Remove / restore components.** Hover a component on the canvas → red × at its top-right. Or use **Components on this screen** in the sidebar with the eye toggle. Removed components are not deleted — restore one or click **Restore all components**. The sidebar count shows visible/total.
- **Switch screens.** Sidebar lists **Android app** (6) and **Desktop app** (7). Click any screen to edit it.
- **Preview.** Hides the sidebar, hover outlines and remove controls; the screen fills the workspace with a small floating bar to return to **Edit** or **Download PNG**.
- **PNG export.** Exports the clean current screen without any studio controls. Android: 360 CSS px at 3× pixel ratio (**1080 × 2280**). Desktop: 1280 CSS px at 1.5× (**1920 × 1290**). Files: `localpilot-android-<screen>.png` / `localpilot-desktop-<screen>.png`.
- **JSON export / Import.** Downloads the complete editable state (`format: "localpilot-app-ui-studio"`, `activeScreenId`, `state` with all screen text/hidden maps). Import restores an earlier round from a JSON file.
- **Copy brief.** Copies a markdown summary of the current screen: platform, screen name, every component marked `[visible]`/`[REMOVED]`, and all edited copy keys/values.
- **Reset.** Restores all 13 screens to the original app UI copy/components (asks for confirmation).

**Suggested loop:** edit → **Download PNG** + **JSON** (optionally **Copy brief**) → send them back with a note like “Home: remove Screen orb row, shorten the heading” → the change is applied to the studio defaults.

## Hosting

- **Project:** `localpilot-vision-studio` (team `bolaji7773s-projects`) · <https://localpilot-vision-studio.vercel.app>
- **Root directory:** `apps/studio` — self-contained assets in `apps/studio/src/assets/{img,fonts}`, `apps/studio/tsconfig.json`, `apps/studio/vercel.json` (Vite, `npm run build`, `dist`) and `apps/studio/.vercelignore`.
- **Manual deploy:** `cd apps/studio && vercel deploy --prod --yes --project localpilot-vision-studio` (Vercel CLI 69.4.0, authenticated as `bolaji7773` on this server). Git auto-deploy is not connected.
- **Hosted verification (29 Dec 2026):** production URL returned HTTP 200 with title `LocalPilot Vision — App UI Studio`; Playwright confirmed 13 screens, 360px Android canvas, Home `Photo scanner`, Chat photo + `What this?`, 3 History cards with `Incomplete · 1h ago`, Settings stats `1 / 2 / 1 / 1.6 MB`, inline edit, PNG export `localpilot-android-home.png` (1080×2280) and zero console errors.
- Dev server used on this turn: `npm run dev:studio -- --host 0.0.0.0` on port 5174.

## Honest limits

- This is an **editable design canvas** of the app/desktop UI screens and windows. It mirrors the dark Android prototype from your `LocalPilot Vision Home` project; the real Android app source separately implements the same dark design (commit `e429f46`) and was published as a JS-only preview OTA on 29 Dec 2026. This studio does not itself rebuild the APK, publish OTA or rebuild the desktop app.
- The `hand.jpg` and `bottle.jpg` sample photos in Chat and History come directly from your uploaded project; the other desktop evidence images are the Daylights sample assets.
- Android native orb/result-sheet colours and the new app icon are source-only until a future APK build; the Android preview OTA is JS-only. Desktop Daylights Optics is source-built here but not released publicly yet (`desktop-v0.1.1` remains the previous UI). The studio does not imply otherwise.
- Text editing, component hide/restore and screen switching are supported. Adding brand-new components, drag-to-reorder, undo history, custom colours, interactive toggle state or multi-user collaboration are not in this version.
- PNG export uses `html-to-image` against the DOM; if an image/font fails to inline, retry or reload. All assets are local/same-origin.

## Source map

| Path | Purpose |
| --- | --- |
| `apps/studio/src/screens.ts` | 13 app screen definitions, artboard sizes, part lists, default copy, desktop chrome copy, state validation, brief generator |
| `apps/studio/src/components/MobileScreens.tsx` | Android dark instrument screens + exact mobile glyph set |
| `apps/studio/src/components/AppScreens.tsx` | Desktop app screen renderers |
| `apps/studio/src/components/Parts.tsx` | Shared `Part` / `T` editing wrappers and `ScreenCtx` type |
| `apps/studio/src/components/Editable.tsx` | Click-to-edit primitive (commit on blur, plain-text paste, Esc cancel) |
| `apps/studio/src/App.tsx` | Studio shell: sidebar, screen switching, inline edit state, layers, preview, PNG/JSON/brief/import/reset, localStorage |
| `apps/studio/src/styles.css` | Studio chrome + desktop styles and export rules |
| `apps/studio/src/mobile.css` | Dark Android app screen styles |
| `apps/studio/src/assets/{fonts,img}` | Bundled Bricolage Grotesque + Instrument Sans, hand/bottle photos and desktop evidence images |
| `tests/app-ui-studio.test.ts` | Screen inventory, artboard sizes, design copy, chrome copy, validator and brief checks |
| `docs/ui-audit/app-ui-studio/` | Editor, preview and export screenshots |

## Verified

- `npm run lint`, `npm run typecheck`, `npm run test` (18 files / 136 tests), `npm run build` and `npm run verify` pass.
- `tests/app-ui-studio.test.ts` (6): 13 screens (6 Android / 7 desktop), 360×760 + 1280×860 artboards, LocalPilot Vision Home Android copy, desktop chrome copy, state validator, change brief.
- Playwright against the running studio (1500×1000): all 13 screens render with zero console errors; Android Home/Chat/History/Settings match the uploaded project layout; inline text edits persist to localStorage; component hide/restore works; **Download PNG** produced `localpilot-android-home.png` / `localpilot-android-chat.png` (1080 × 2280) and `localpilot-desktop-assistant.png` (1920 × 1290); JSON export → import round-trip works; Preview hides controls.
- Production build (`npm run build -w @aura/studio`) succeeds with fonts and used images bundled.
