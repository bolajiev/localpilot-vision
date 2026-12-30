# LocalPilot Vision — Capture-First Mobile Companion

> **Desktop parity (30 Dec 2026):** the Electron desktop app now uses the same **LocalPilot Vision Home dark** rules (canvas `#0A0B0D`, cards `#141519`, hairlines `#24262C`, blue `#8C9BFF`, orange `#FF5A14`), the same Copy / Save note-only answer actions (no Edit), full-size image preview, and the same compact fast-reply budget (96 image tokens / 48 reply tokens / 2048 context / 4 threads / GPU-first with CPU fallback / eager preload). See `docs/DESKTOP_REDESIGN.md`, `docs/DESIGN_SYSTEM.md`, and `evaluation/outputs/desktop-speed-benchmark.json`.

> **Current UI (29 Dec 2026) — LocalPilot Vision Home dark instrument redesign.** The Android app now follows the user's dark 360×760 project: **Photo scanner** home (`#0A0B0D` canvas, `#141519` cards, `#24262C` borders, `#8C9BFF` blue icons, `#FF5A14` orange actions), **Chat** session with photo / question bubble / `LocalPilot Vision · On-device` answer / Copy–Share / rounded composer, **History** grouped Today / Yesterday with 72px thumbnails and orange incomplete state, and **Settings** cards (On-device AI, Screen orb, Sync sessions, Desktop link, storage stats, clear, updates, version footer). Rendered previews: [`docs/ui-audit/mobile-dark/`](ui-audit/mobile-dark/). This supersedes the Daylights-light mobile descriptions kept below for history. All existing capture, QVAC local inference, edit/original, sync/pairing/handoff, Screen orb, updates, storage and OTA behaviors are preserved. The Kotlin native orb/result-sheet source was recoloured to the dark palette too, but the installed `0.4.0` APK keeps its existing native overlay until a future native build; JS-only OTA updates the app screens. Published as a JS-only **preview OTA** for runtimes `0.1.0`–`0.4.0` on 29 Dec 2026 from commit `e429f46` (`0.1.0` `01a2c338-5eda-73bd-a662-35c0cdd33b13`; `0.2.0` `01a2c33d-0380-7d07-b8db-3612df7bfacc`; `0.3.0` `01a2c342-3a75-7121-b031-dba28568d129`; `0.4.0` `01a2c346-0e26-7f32-8100-31312c8d38c0`; all four manifests HTTP 200; record [`evaluation/outputs/mobile-ota-dark-home.json`](../evaluation/outputs/mobile-ota-dark-home.json)).

> **Latest keyboard + photo source fixes (2026-12-30; preview OTA from commit `20c9ccd`: `0.1.0` `01a2c45f-a097-7a15-9db9-47b47a88ed52`; `0.2.0` `01a2c463-e9d7-710e-9400-a4991f732c26`; `0.3.0` `01a2c468-5452-79c0-82e9-aca5dc5afe1d`; `0.4.0` `01a2c46c-9246-7227-9b27-17c958ec5373`; all manifests HTTP 200; record `evaluation/outputs/mobile-ota-keyboard-fix.json`):** on Android 15+ edge-to-edge the Chat composer now lifts above the open keyboard (using the reported IME inset, with the same hook protecting the Devices form) and the thread scrolls to the newest message; older Android keeps native resize. The Chat **+** button now opens an **Add a photo** sheet asking **Take photo** (camera) or **Choose from library** (upload), dismissing the keyboard first. `npm run verify` 18 files / 140 tests; screenshot `docs/ui-audit/mobile-dark/chat-add-photo.png`.

> **Latest fixes (29 Dec 2026; preview OTA from commit `40e41ec`: `0.1.0` `01a2c3c0-5d93-7555-885b-a4ce002ec10d`; `0.2.0` `01a2c3c4-9090-7d24-a78e-6adc66c59b25`; `0.3.0` `01a2c3c9-3843-758e-a321-c31215f7468c`; `0.4.0` `01a2c3cd-db7d-72ca-aac2-555ddeef2a8e`; all manifests HTTP 200; record `evaluation/outputs/mobile-ota-speed-fix.json`):** new scans capture first and create a brand-new conversation with the image preview attached; stale Screen-orb open-session events can no longer jump the app back to an older chat (session keyed by conversation id); draft/pending/chat images open a full-screen **Photo preview** sheet; the answer **Edit** action was removed (Copy/Share only). Inference speed pass: Android GPU (Vulkan/OpenCL + cached `openclCacheDir`) with CPU fallback, 4 CPU threads, image cap `512 → 96` tokens, output cap `160 → 48` tokens, context `4096 → 2048`, compact mobile prompts and 25-word replies, picker quality `0.9 → 0.7`, and eager model preload at app startup. CPU-only benchmark (`evaluation/outputs/mobile-speed-benchmark.json`): case A run **247.3 s → 23.6 s** (10.5×), first token **92.3 s → 13.6 s** (6.8×), prompt 668 → 169 tokens. GPU/real-phone latency remains for the user's phone test.

> **Daylights Optics update (source):** mobile screens followed the Daylights system before the dark redesign — viewfinder home with tactile orange shutter, observation-sheet results with pinned evidence, 2-column contact-sheet History, open instrument Settings and the Daylights floating orb/native sheet. Fonts are bundled in `assets/fonts/`, app/adaptive icons in `assets/icon.png` / `assets/adaptive-icon.png`. Functional flows and limits below are unchanged; a new native build is required to ship the updated icon/native overlay colors.


Scope: Expo / React Native phone app (`apps/mobile`). The redesign removes the
chat-app interaction model while keeping all working capture, inference,
streaming, edit/original, sync/handoff, pairing, model cache, storage and OTA
functionality. The follow-up `0.3.0` Android release added the floating
[Screen orb](SCREEN_ORB.md); `0.4.0` moves the Screen orb answer into an
on-screen bottom sheet over the current app (drag down to close, no app
switch) and tightens this shell further: no Recent results on Assistant, no
Photo/Document/Screen tag bar, no boxed chat/result cards — an open editorial
layout (see [SCREEN_ORB.md](SCREEN_ORB.md) §2 and
[`ui-audit/mobile-orb2/`](ui-audit/mobile-orb2/)).

## 1. What felt like a chat app

- Bottom tab **Chats** opened a conversation list with a persistent **New chat**
  button.
- The main screen showed right-aligned user bubbles and assistant messages in a
  messenger thread.
- A permanent bottom composer (textarea + send button + attachment tools) was
  always visible.
- The empty state and follow-ups were framed as starting/continuing a chat.
- Devices/desktop pairing was a separate main tab rather than part of a single
  assistant flow.

## 2. New mobile structure

### Bottom tabs — Assistant / History / Settings
One integrated inset navigation bar (implemented earlier) now maps to product
areas rather than chat:
- **Assistant**: capture workspace + desktop link + recent results.
- **History**: saved captures/results list with image thumbnails, result snippet
  and relative time (secondary view; no message counts or conversation framing).
- **Settings**: on-device AI, **Sync sessions**, storage (`Sessions` / `Entries` /
  `Photos` / `Local`), app updates, about.
- Desktop linking is a sub-screen with a back header (`Desktop link`); it is
  reached from the Assistant **Desktop link** card or Settings. If sync is
  configured and the user is signed in, tapping **Link desktop** opens the QR
  scanner directly on mount.

### Assistant home (`screens/AssistantScreen.tsx`)
- Brand kicker `LocalPilot Vision`, title `Assistant`, live local-model pill
  (`READY` / `PREPARING` / `LOCAL`).
- **Capture panel**: `Understand anything you see.`, plain `Photo / Document /
  Screen` capture-type selector, large **Take photo** and **Choose image**
  actions. Calling capture from here creates the session and opens the
  camera/library immediately.
- **Desktop link card**: real state-driven copy/actions:
  - `Set up` when sync is not configured,
  - `Sign in` when signed out,
  - `Open` with count when handoffs are waiting,
  - `Link desktop` when signed in; opens the QR scanner directly.
- **Recent results**: up to three structured result cards with leading image
  thumbnail, title, assistant-result snippet and relative time. `History`
  opens the full list. No conversations/chat list or New chat button.

### Session screen (`screens/SessionScreen.tsx`)
A capture session is an evidence/result record, not a chat:
- Header: back, `LocalPilot Vision` kicker + session title, `⋯` options sheet
  (Sync session, Send to another device, Delete session). No message counts or
  timestamps subtitle.
- **Empty session**: what-are-you-capturing selector (`Photo / Document /
  Screen`) and **Choose image** / **Take photo** buttons.
- **Intake state after an image is picked**: `New capture` panel with a large
  preview and remove button, optional `What do you want to know?` form field
  (empty uses the plain default question), capture-type selector, primary
  **Analyze image** and secondary **Add another image**. The optional input is
  a form field inside the panel — not a chat composer.
- **Structured cards (`components/MessageBubble.tsx`)**:
  - User input is an **Instruction** card with forward-arrow marker, image
    evidence preview, text and time.
  - Assistant output is a **Result** card with aperture marker, time, edited
    pill, full readable body, original-result reveal and explicit Copy / Share /
    Edit actions.
  - No left/right bubbles, no messenger alignment.
- **Real processing card**: while local inference runs, a Result placeholder
  shows `Getting ready…` (model load with real progress bar when available) or
  `Understanding image…`, elapsed seconds and a **Stop** button. No fake
  timeline or invented stages.
- **Error/cancel card**: inline banner with Try again / Dismiss preserved.
- **Follow-up**: after a result, a single **Follow up on this image** action
  opens a `BottomSheet` with an Instruction form field, optional new image
  attachments (Add photo / Take photo, remove buttons), and Cancel/Send. The
  sheet closes on send; there is no persistent chat input.
- Existing session options and safety flows preserved: Sync session, Handoff
  sheet, Delete session confirmation, explicit photo share confirmation,
  remote photo download, copy/edit/original result, retry/cancel.

### Mobile terminology + copy
- Visible product name is **LocalPilot Vision** across boot, Assistant,
  Welcome, Settings, Devices, pairing scanner and handoff/auth copy.
- Chat wording in primary UI replaced with capture/session/result/instruction
  language (`New capture`, `Sync sessions`, `Desktop link`, `Sessions`,
  `Entries`, `Clear sessions and photos`).
- Welcome screen is capture-first: `Understand anything you see.`, explanatory
  sentence, **Start with a photo** primary action and privacy footnote.

## 3. Verification

- `npm run typecheck -w @aura/mobile` — pass.
- `npm run lint` — pass.
- `npm run test` — **13 files / 106 tests** pass (mobile design-system, OTA and
  everyday-UX tests updated for the new screens and wording).
- Temporary RN Web harness (real mobile components, real Ionicons font,
  headless Chromium `390×844 @2x`) rendered and inspected:
  - `docs/ui-audit/mobile-control/assistant-empty.png`
  - `docs/ui-audit/mobile-control/assistant.png`
  - `docs/ui-audit/mobile-control/history.png`
  - `docs/ui-audit/mobile-control/session-empty.png`
  - `docs/ui-audit/mobile-control/session-intake.png`
  - `docs/ui-audit/mobile-control/session-result.png`
  - `docs/ui-audit/mobile-control/session-streaming.png`
  - `docs/ui-audit/mobile-control/settings.png`
  All eight screens rendered with zero application errors; the intake screen's
  initial auto-scroll issue was found in the rendered check and fixed so the
  heading, preview and form field start at the top.
- Mobile OTA for commit `3af7084` was published to both runtimes:
  - runtime `0.1.0`: Android update `01a293b5-cc68-73d7-b2cd-cd04c0b2df22`,
    group `fd71b3b4-f695-4beb-8842-bae278e9f1a8`.
  - runtime `0.2.0`: Android update `01a293b7-e1e1-771c-a417-ac5cc0bbfb76`,
    group `eb7aa80a-42dd-475b-bcd0-ed18447f8ddf`.
  The Expo Updates manifest endpoint returns HTTP 200 with matching IDs and
  app name `LocalPilot Vision` for both runtimes. Physical Android device
  visual/gesture/keyboard checks remain pending hardware.
