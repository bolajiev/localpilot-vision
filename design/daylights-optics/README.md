# Daylights Optics — design & marketing source

Everything visual for LocalPilot Vision lives here, alongside the production tokens in
`packages/ui-tokens` and `apps/mobile/src/theme.ts`.

## Boards (editable HTML → PNG)

| Board | PNG | Editable source |
| --- | --- | --- |
| Identity — mark, palette, type, motion, voice | `boards/brand-board.png` | `boards/brand-board.html` |
| Mobile — viewfinder, observation sheet, orb overlay, contact sheet, settings | `boards/mobile-board.png` | `boards/mobile-board.html` |
| Desktop — main window, field notes, orb, Night Optics, contact sheet | `boards/desktop-board.png` | `boards/desktop-board.html` |

Shared board styles: `boards/boards.css`. Fonts (OFL): `fonts/BricolageGrotesque-Variable.ttf`,
`fonts/InstrumentSans-Variable.ttf` + `OFL-*.txt`.

Boards were rendered with Playwright Chromium (headless) at 1.25–1.5× density. Board sample images
(`sample/*.svg`) are illustrative evidence for design review only; the app itself never loads them.

## Identity assets

- `assets/app-icon.svg` + `icon-1024.png`, `icon-512.png` — full paper icon.
- `assets/adaptive-foreground.svg` — Android adaptive foreground (mark inside safe zone).
- `assets/orb.svg`, `orb-256.png` — floating lens on transparent.
- `assets/wordmark.svg`, `wordmark.png` — horizontal lockup + tagline.

Production copies: `apps/mobile/assets/icon.png`, `apps/mobile/assets/adaptive-icon.png`,
`apps/desktop/assets/icon.png`, tray mark in `apps/desktop/electron/main/tray-icon.ts`.

## Marketing kit (`marketing/`)

- `hero-light.png` / `hero-dark.png` — 1600×900 landing + GitHub hero; `social-preview.png` 1600×800.
- `store-mobile-01.png` … `store-mobile-04.png` — 1080×1920 store-format frames built from the
  implemented mobile board renders (`marketing/renders/mobile-*.png`).
- `desktop/` — `01-assistant-home.png` … `10-field-notes-error.png`:
  - 01–07, 09, 10 are real Electron captures from `evaluation/outputs/`.
  - 08-field-notes.png composes the actual QuickPopup renderer output (`renders/field-notes-overlay.png`,
    rendered from the built `dist` with a sample session) over the sample dialog backdrop.
- `launch-copy.md` — launch posts, store descriptions, social snippets, release notes.
- `launch-film/` — HyperFrames project + `launch-film.mp4` (1920×1080, 30 fps, 24.8 s, silent; see
  `launch-film/REVIEW.md`).

### Honest limits

- The mobile store frames are **design renders of the implemented mobile UI**, not captures from a
  physical Android device. Recapture on a device after the next approved APK build before publishing
  them to Google Play.
- Desktop shots are real Xvfb Electron renders on Linux; Windows-native window behavior is not verified.
- The launch film has no audio track because no music/TTS source was available in this environment;
  `launch-film/REVIEW.md` explains how to add a music bed.
- The Android Daylights preview OTA is live (runtimes `0.1.0`–`0.4.0`, JS-only; no APK rebuild yet).
- Public `desktop-v0.1.1` still carries the previous UI; the desktop Daylights release is deferred.
