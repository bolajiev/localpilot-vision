# LocalPilot Vision — Daylights Optics design system

> **See it. Know it. Keep it local.**

Daylights Optics is the single visual language for LocalPilot Vision on Android and desktop.

> **Android companion update (29 Dec 2026):** the Android app now uses the dark **LocalPilot Vision Home** instrument palette (`#0A0B0D` canvas, `#141519` cards, `#24262C` borders, `#F5F5F0` ink, `#8C9BFF` blue icons, `#FF5A14` orange actions) via `apps/mobile/src/theme.ts` — see [MOBILE_COMPANION.md](MOBILE_COMPANION.md). The Daylights Optics system below continues to govern desktop and the studio desktop screens.
 It treats the product as a **private optical instrument**, not a chatbot: paper for thinking, ink for evidence, signal orange for capture, cobalt for understanding, and a lens that stays on your device.

| Board / asset | File |
| --- | --- |
| Identity board (palette, type, mark, motion, voice) | [`design/daylights-optics/boards/brand-board.png`](../design/daylights-optics/boards/brand-board.png) |
| Mobile board (viewfinder, observation sheet, screen orb, contact sheet, settings) | [`design/daylights-optics/boards/mobile-board.png`](../design/daylights-optics/boards/mobile-board.png) |
| Desktop board (main window, field notes, orb, contact sheet, Night Optics) | [`design/daylights-optics/boards/desktop-board.png`](../design/daylights-optics/boards/desktop-board.png) |
| Editable board sources | `design/daylights-optics/boards/*.html` + `boards.css` |
| Tokens | `packages/ui-tokens/src/theme.css`, `packages/ui-tokens/src/index.ts`, `apps/mobile/src/theme.ts` |
| Marketing kit | `design/daylights-optics/marketing/` |
| Fonts + licences | `design/daylights-optics/fonts/`, `apps/mobile/assets/fonts/` |

## 1. The idea

A camera viewfinder and a field notebook, not a dashboard.

- **Capture** is physical and bright: the shutter bar, the orange reticle, the one-tap lens.
- **The frame is evidence**: the captured image is always visible — pinned as proof in the floating field notes, printed at the top of an observation sheet, and collected on a contact sheet in History.
- **The answer is an observation**: set in Bricolage Grotesque with a cobalt rule, dated, marked *Kept local*, and editable without losing the original model output.
- **Local is visible**: a real privacy seal appears beside answers, in the desktop rail and on the native overlay because VisionPsy2 really runs on the device. It is never a marketing badge pasted onto cloud inference.

The product name shown to people is **LocalPilot Vision**. Internal packages, bundle IDs, deep-link scheme (`aura`) and data paths stay `aura` / `@aura/*` so existing installs, OTA updates and sync are preserved.

## 2. Color — Daylight (default) and Night Optics

| Role | Daylight | Night Optics | Use |
| --- | --- | --- | --- |
| Paper | `#F7F7F2` | `#0C0D0F` | Main canvas |
| Paper raised | `#FFFEFA` | `#15171A` | Sheets, popovers, presses |
| Paper sunken | `#ECEDE5` | `#090A0C` | Wells, secondary buttons |
| Ink | `#0C0D0F` | `#F7F7F2` | Type, rules, viewfinder glass |
| Ink soft / muted / faint | `#3D4045` / `#5B5E62` / `#7B7E7E` | `#D4D5D0` / `#A7AAA7` / `#7C8083` | Supporting copy |
| Rule / strong | `#D5D6CD` / `#A6A99F` | `#2E3238` / `#484C54` | Structure |
| **Signal Orange** | `#FF4D00` (pressed `#E34400`) | `#FF5A14` | Shutter, scan, active capture, warning |
| **Cobalt** | `#2447F5` (pressed `#1837D6`) | `#7D93FF` | Answers, understanding, local trust, links |
| Orange wash | `#FFE8DE` | `#3A2016` | Selected capture row, errors |
| Cobalt wash | `#E4E8FF` | `#1B2350` | Local seals, answer context |
| Danger | `#C5360A` | `#FF7A52` | Real error / destructive copy |

Rules:

- **Orange never means “save” or “understand”; cobalt never means “record”.** The roles stay fixed in both themes.
- Orange buttons carry **ink text** (`#0C0D0F`) for AA contrast — never white on orange.
- Cobalt buttons carry **paper text** in Daylight and ink text on the lighter Night cobalt.
- `data-theme="light"` is **Daylight**, the default on desktop since this redesign. `data-theme="dark"` is **Night Optics**. `Settings → General` still offers both (labelled Light and Dark).
- Mobile is Daylight only; there is no hidden dark mode or fake dynamic theme.
- CSS variables keep the existing `--aura-*` semantic names mapped to the new `--lp-*` primitives so legacy dialogs stay on-system; new shell code uses `--lp-*`.

## 3. Typography

| Face | Role | Weights | Licence |
| --- | --- | --- | --- |
| **Bricolage Grotesque** | Display, headings, answer text, tactile blocks | 500 / 600 / 700 / 800 | SIL OFL 1.1 |
| **Instrument Sans** | UI, body, labels, footnotes | 400 / 500 / 600 / 700 | SIL OFL 1.1 |
| **System monospace** | Real measurements only: `1440 × 900`, `4.2 s`, paths, hashes, frame indices | — | OS |

- Desktop loads `@fontsource-variable/bricolage-grotesque/opsz.css` and `@fontsource-variable/instrument-sans/index.css` through Vite; fonts are bundled in `dist/assets` and load under the Electron CSP (`font-src 'self' data:`).
- Mobile ships static instances in `apps/mobile/assets/fonts/` (generated from the OFL variable fonts, pinned at `wdth=100`, Bricolage `opsz=40`) and loads them with `expo-font` before first paint. Static faces avoid Android synthetic-weight surprises.
- No uppercase micro-kickers. Labels are sentence case in Instrument Sans or Bricolage. Mono is never used for slogans, nav labels or decoration.
- Display scale: desktop `58–68px` hero, `34–46px` page titles, `22px` answers; mobile `38px` display, `30px` title, `21–22px` answers, `15px` body, `12px` footnote.

## 4. The Daylight Sight mark

Three shapes, one idea (SVG in `apps/desktop/src/components/Icons.tsx`, `apps/mobile/src/components/BrandMark.tsx`, `design/daylights-optics/assets/`):

1. **Open ink lens ring** — an aperture left open to the world; a gap at upper-right.
2. **Signal-orange sun** — nested in the opening; daylight captured.
3. **Cobalt inner arc** — understanding inside the lens.

Mark sizes: 26–40px in app chrome, 74–118px in empty states/onboarding, 512/1024px app icon on Paper. On dark surfaces the ring becomes Paper/white and the arc shifts to `#8EA2FF`; the sun stays orange. Never place the mark inside a generic white circular button, never outline it in orange, never rotate the sun out of the opening.

App icons: `design/daylights-optics/assets/app-icon.svg` (`icon-1024.png`/`icon-512.png`), adaptive foreground `adaptive-foreground.svg`; mobile copies live in `apps/mobile/assets/icon.png` and `adaptive-icon.png`; desktop packaging uses `apps/desktop/assets/icon.png`; the tray uses a 32px Daylights mark.

## 5. Layout & components

### Desktop (`apps/desktop/src/shell.css`, `styles.css`)

- **Rail (232px)** — open paper column separated by an ink rule, not a dark sidebar. Orange *New capture* button, nav with an orange left mark, real local seal + model state at the foot.
- **Top bar (64px)** — brand / page in Bricolage, *Link phone* quiet action, orange *Quick scan* button with shortcut.
- **Home** — single bold object: the **ink instrument stage** with an animated aperture viewfinder and orange shutter bar. Left: tagline, `What do you see?`, plain lede, real local model state, privacy seal. Below: three ruled capture actions (`Observe screen`, `Choose window`, `Attach image`) and three open status columns (`Screen orb`, `Phone link`, `Local model`). No boxed cards.
- **Capture intake** — new observation sheet: framed evidence print with orange pin on the left, ruled question form on the right, orange *Analyze capture* action.
- **Observation sheet (session)** — user frame as a printed evidence image, `You asked` + orange rule, answer with aperture mark, `Local` seal, cobalt rule, real model/duration metadata, copy/edit/note safe actions and on-demand follow-up composer.
- **History** — left **contact sheet**: 2-column prints with pins, index stamps, captions, hover actions; right observation workspace. Empty state uses the large Daylight Sight.
- **Activity** — open ruled log, no cards.
- **Floating orb (64×64 window)** — ink disc, paper open ring, orange sun, cobalt arc, sighting ticks; hover opens the sun. Always dark on any wallpaper so it stays legible.
- **Field notes (436px popup)** — paper card with a 4px orange→cobalt top rule and ink border. Header shows the captured frame as a **pinned proof tile** (orange pin) plus source and cached-frame state. Turns show `You asked` (cobalt rule), the answer in Bricolage (cobalt rule), a local footer (`On this computer · model · duration`), `Copy` / `Open in app`, and the always-ready follow-up composer. Loading uses a rotating orange/cobalt iris. Stop/scan/close/drag/Esc behavior is unchanged.
- **Dialogs/settings/capture picker** — Daylights overrides in `styles.css`: paper sheets with ink border, offset print shadow, Bricolage headings, ruled settings sections with alternating cobalt/orange left bars, no pill buttons or blurred glass.

### Mobile (`apps/mobile/src/`)

- **Home viewfinder** — brand mark + real local status seal; tagline, `What do you see?`, plain copy; ink **Viewfinder** stage with concentric optics, orange sun/reticle, corner brackets and mono captions; orange **Take photo** shutter bar (not a Shazam/Lens circle clone); ruled library button; active orange-wash **Screen orb** row; **Desktop link** row; real privacy seal; flat ruled tab bar.
- **Observation sheet (session)** — evidence print always at the top with orange pin; `You asked` + question; assistant answer with Daylights mark, `Kept local` seal and cobalt rule; actions per answer; follow-up opens the existing sheet.
- **History** — 2-column contact sheet of 4:3 evidence prints with pins and index stamps; caption, answer snippet and real status.
- **Settings** — open ruled sections (On-device AI, Screen orb, Devices & sync, Storage readout in ink, App updates, About), preserving every existing model, orb, sync, OTA and clear-data control.
- **Screen orb + native result sheet** — the Android overlay view draws the same ink disc/open ring/orange sun/cobalt arc; the native bottom sheet is paper with an orange top stripe, Bricolage text, `Copy`, cobalt `Open in LocalPilot` and `Kept on this phone`. (Kotlin source updated; native runtime behavior still needs hardware verification.)
- **Welcome/boot/empty states** — Daylight Sight in a paper circle, tagline in cobalt, captive paper buttons.

## 6. Motion — the aperture signature

One idea: **the aperture closes to scan and opens with the answer.**

- Desktop viewfinder iris: six orange ticks rotate 60° on hover/focus and collapse on press. Field-notes loading iris rotates while the local model is reading. Speak/streaming uses the existing caret; answer arrival reveals the cobalt rule.
- Mobile orb/preview rings, `PressableScale` press springs, `Reveal`, tab indicator and screen transitions remain the existing motion kit (`apps/mobile/src/components/motion.tsx`).
- No ambient motion on content, no hover lifts on every card.
- `prefers-reduced-motion` / `AccessibilityInfo.isReduceMotionEnabled` removes loops and transitions across both platforms; every state is still legible statically.

## 7. Voice & copy

- Plain, exact, calm. Lead with what happened: “A sync error is blocking the folder. Your edits are safe on this computer.”
- CTA verbs stay consistent: *Take photo*, *Choose from library*, *Analyze capture*, *Quick scan*, *Observe screen*, *Copy*, *Open in app*, *Follow up on this capture*.
- Real status only: local model state, capture dimensions, cached-frame reuse, elapsed time, model id, file sizes. Never invent confidence percentages, fake steps, or "AI magic".
- Local phrasing: *Kept on this device*, *Kept local*, *On this computer*, *No cloud vision call*. These appear only where inference/storage is genuinely local; sync/handoff copy stays explicit about what is uploaded (text only by default; images require consent).
- Sentence case in UI. No numbered markers unless order is real. No decorative uppercase.

## 8. Platform token mapping

| Concept | CSS (`packages/ui-tokens/src/theme.css`) | JS (`packages/ui-tokens/src/index.ts`) | Mobile (`apps/mobile/src/theme.ts`) |
| --- | --- | --- | --- |
| Canvas | `--lp-paper`, `--aura-canvas` | `colors.paper` / `colors.canvas` | `colors.paper` / `colors.canvas` |
| Raised sheet | `--lp-paper-raised` | `colors.paperRaised` | `colors.paperRaised` |
| Ink | `--lp-ink` | `colors.ink` | `colors.ink` |
| Capture | `--lp-orange` | `colors.orange` | `colors.orange` |
| Answer/local | `--lp-cobalt` | `colors.cobalt` | `colors.cobalt` |
| Display / UI | `--lp-display` / `--lp-sans` | `typography.fontDisplay` / `fontSans` | `fonts.display*` / `fonts.body*` |
| Measure only | `--lp-mono` | `typography.fontMono` | `fonts.mono` |

`apps/mobile/src/theme.ts` remains the only place in the mobile source allowed to hold hex colors or literal type sizes (enforced by `tests/mobile-design-system.test.ts`).

## 9. Marketing kit

`design/daylights-optics/marketing/` contains:

- `hero-light.png`, `hero-dark.png`, `social-preview.png` — landing/GitHub hero (actual Electron home + mobile design render).
- `store-mobile-01.png` … `store-mobile-04.png` — 1080×1920 store-format frames. These are **design renders of the implemented mobile UI** built from the same boards/markup; recapture on a physical device after the next APK build before publishing to Google Play.
- `desktop/` — real Electron captures (home, observation sheet, contact sheet, intake, settings, Night Optics, orb, field-notes overlay).
- `launch-copy.md` — launch post, short/long descriptions, social posts and release notes copy.
- `launch-film/` — 20-second launch film rendered from actual app captures + Daylights motion with HyperFrames.

**Publishing status:** the **Android Daylights OTA is live on the `preview` branch** for runtimes `0.1.0`–`0.4.0` (published 28 Dec 2026 after approval; IDs in `docs/UPDATES.md` and `evaluation/outputs/mobile-ota-daylights.json`). It is JS-only — the app icon and native overlay palette still need a new APK. The public `desktop-v0.1.1` installers still carry the previous UI; the desktop Daylights release is deferred until after the Android test.
