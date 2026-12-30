# LocalPilot Vision — Desktop Quick-Scan Orb, Screen Chat & Open Assistant

Scope: the Electron desktop app (`apps/desktop`). This pass moves the PC from
a boxed control-centre dashboard to the same product model as mobile: a
floating quick-scan orb, a small multi-turn **screen chat** over the current
app, and an open, cardless desktop workspace. Existing local inference, capture
cache, sync, handoff, model cache, safe-action, settings and History storage
logic are kept.


## 0.2.0 — Main-process helper: capture bar, screenshot snip, waiting answer panel, Setup-only

The desktop app is now a quiet tray helper instead of a dashboard. The user's feedback was that the
0.1.3 build still felt like a mobile-sized dashboard inside a PC window, the flow was backwards,
and the model appeared to reload on every scan. 0.2.0 keeps the LocalPilot Vision Home dark palette
but changes the product shape and the runtime ownership:

- **Setup is the only main window** (`apps/desktop/src/SetupApp.tsx`): first run opens Setup with
  Local AI (download/load/real status and backend label), how capture works, optional **Floating
  orb** switch (off by default), Phone link (pair, handoff inbox, advanced sync/account/settings
  modal), update check, clear scans, and **Finish setup**. Finishing saves `onboarded: true` in the
  main-process store and hides the window to the tray. Reopening from the tray reloads Setup;
  closing hides it. The old Home/History/Activity dashboard is no longer rendered
  (`apps/desktop/src/main.tsx` routes by `?surface=` with Setup as default; the legacy components
  remain in the tree only for old unit coverage).
- **Capture bar** (`surfaces/CaptureBar.tsx`, 462×64, opaque `#141519`): opens from
  `Ctrl+Shift+Space` / tray click / tray **Capture screen** and offers **Screen**, **Window**,
  **Area**, **Image**; Esc or close cancels. Blur dismisses it unless a capture transition is in
  flight.
- **Window picker** (`surfaces/WindowPicker.tsx`): real `desktopCapturer` window thumbnails via
  `helper.listTargets()`, click to capture, Esc cancels, hides LocalPilot windows.
- **Area snip** (`surfaces/SnipOverlay.tsx`): a frozen full-display overlay with dim mask, orange
  drag rectangle and live pixel size badge. On release the coordinates are cropped from the real
  PNG with DPR scaling (`cropCaptureImage`) into an authorized temp capture, then the result opens
  the waiting panel. Esc/right-click cancels and cleans the temp frame.
- **Waiting answer panel** (`surfaces/AnswerPanel.tsx`, 440px wide, opaque `#101114`): shows the
  captured preview/source name/dimensions, input and quick chips **Explain this**, **Read the
  text**, **What's wrong?**. No conversation, model call, or attachment is created until the user
  asks. Once asked it streams the answer with phase status, Stop, Try again, **Copy**, **Save
  note**, follow-up composer, and Enter-to-send; Esc/close stops work and clears the pending temp
  capture. No side-by-side loading layout and no translucent chrome.
- **Recent scans in the tray:** the tray menu shows real model status, **Capture screen**,
  **Recent scans** submenu (from the persisted main-process store; clicking opens that scan in the
  answer panel), optional orb, Setup & settings, Quit. The tray tooltip includes model status and
  the shortcut.
- **Persistent model worker:** the main process already owned `VisionEngine`; startup now warms it
  once when the model cache is ready and `config.appEnv !== 'smoke'`, independent of any renderer
  window. Capture/ask runs in `HelperAssistant` (`electron/main/helper-assistant.ts`), which creates
  conversations, persists attachments/messages/runs, and calls `VisionEngine.analyze` directly.
  The resolved backend is reported by `QvacVisionProvider` (`onBackendResolved`, including the
  actual `stats.backendDevice` after inference), cached in `<userData>/backend.json` via
  `saveBackendPreference`, and reused by `resolveDevice()` on the next launch
  (`readBackendPreference() ?? 'gpu'`); `AURA_MODEL_DEVICE=cpu|gpu` still overrides. A cached CPU
  choice avoids repeating a failed GPU attempt, and GPU failures still retry CPU automatically
  within a run.
- **Renderer/helper contract:** `DesktopApi.setup.finish` and `DesktopApi.helper.*` in
  `electron/shared/ipc.ts` / `preload/index.ts`; helper state broadcasts on `helper:state` to all
  helper windows; panel updates on `helper:panel`. All helper windows are sandboxed,
  context-isolated, navigation/webview-blocked, and do not expose Node APIs.
- **Smoke rewrite (`scripts/desktop-smoke.mjs`):** 13 checks under Xvfb — first-run Setup-only
  window with orb off, preload isolation, config/model cache/update state, invalid IPC rejection
  without loading the model, safe note action, tray/hotkey/orb toggle, capture bar → waiting panel
  with zero conversations/model load, window picker, area snip crop → panel, Finish setup hides
  window + marks onboarded, helper works with Setup hidden and recent scans reopen from the store,
  zero page/console errors. Screenshots: `evaluation/outputs/helper-*.png`.
- **Verification (30 Dec 2026):** `npm run lint` pass; `npm run typecheck` pass (all workspaces,
  desktop `0.2.0`); `npm run test` **20 files / 150 tests** pass (new
  `tests/desktop-helper.test.tsx`; updated `tests/ai.test.ts` backend reconciliation,
  `tests/desktop-speed.test.ts`, packaging version guard); `npm run build` pass; `npm run
  smoke:desktop` **13/13** pass. A separate real-model run (production app env, not smoke) loaded
  VisionPsy2-850M once in the main process, saved `backend.json` with the resolved device, asked
  through the waiting panel, persisted 1 conversation / 2 messages / 1 attachment / 1 run, and
  reopened the scan from recent. Real-device Windows tray/hotkey/snip behavior remains for the
  user's Windows test.

### Desktop design project pass (0.1.3, superscripts 0.1.2)

Applied the user-uploaded `LocalPilot Vision-project.zip` desktop artboards to the real Electron app
(`apps/desktop/src/design-v2.css`, `SettingsPage.tsx`, restructured `ControlRail`, `ControlCentre`,
`SessionView`, `MessageItem`, `HistoryView`, `ActivityFeed`, `QuickPopup`, `CaptureModal`):

- Cleaner rail (brand, Quick scan, Home/History/Activity/Settings, local privacy card) and minimal
  topbar (page title + shortcut/model pills). Removed duplicate breadcrumb/Link phone/topbar Quick scan
  and old rail phone/inbox/save clutter.
- Home redesigned to the supplied scanner card + three capture cards + three status cards.
- Intake uses the supplied large preview card (Full size preview + Retake), “Ask about it” form,
  suggestion chips, local privacy note and full-width Analyze capture.
- Chat result is the supplied centered 760px thread with right image/question bubble,
  `LocalPilot · Answered on this computer`, Copy / Save note pills and an always-ready follow-up
  composer. Edit UI removed; topbar/session clutter removed.
- History uses search + Clear history + Today/Yesterday full-width cards (no split contact-sheet).
- Activity uses Events + Model runs cards with Done/Stopped and honest `—` for unavailable stats.
- Settings is the supplied four-card page (Local AI / Sync / Privacy / Diagnostics); old tabbed modal
  stays reachable behind “Sync setup, account & advanced diagnostics…” and pairing/inbox dialogs.
- Dialogs restyled: Choose a window selection grid, Pair your phone, Photo preview, Clear all scans?,
  Send image to phone? with preview. Screen chat popup follows the supplied Orb board.
- Speed configuration and eager preload from 0.1.2 are unchanged.

Release: `desktop-v0.1.3` (GitHub Actions run `52719640648`, commit `10f8800`). Smoke: 21/21.

## 0. LocalPilot Vision Home dark + speed pass (current source — 0.1.2)

The desktop app now uses the same **LocalPilot Vision Home dark instrument** rules as Android — see
[`docs/DESIGN_SYSTEM.md`](DESIGN_SYSTEM.md), `apps/desktop/src/home.css` and the 30 Dec 2026 decision
D32 in [`docs/DECISIONS.md`](DECISIONS.md):

- **One dark theme across every surface:** `#0A0B0D` canvas, `#141519` cards, `#24262C` hairlines,
  `#F5F5F0` ink, `#8C9BFF` blue local accents/icons and `#FF5A14` signal orange for capture/primary
  actions. `main.tsx` sets dark before first paint; `useLocalStore` and the main-process store
  migrate older `light` settings to dark; Settings explains the single appearance instead of a
  light/dark toggle. All surfaces follow it: rail, topbar, Home, capture intake, Chat, History,
  Activity, Settings, capture picker, dialogs, floating orb and quick screen chat.
- **Same interaction rules:** answer actions are **Copy / Save note** only — the Edit answer UI and
  callback are removed (older edited messages still expose the preserved original for review).
  Intake previews, pending follow-up images and chat attachment images open a full-size **Photo
  preview** dialog.
- **Faster replies (top priority):** compact desktop budget (`ctxSize 2048`, `imageMaxTokens 96`,
  `predict 48`, 4 CPU threads/4 batch threads, 300 s timeout), GPU requested by default with
  automatic CPU fallback (`AURA_MODEL_DEVICE=cpu` forces CPU), compact desktop system prompts with
  the same honesty/safety rules + 25-word answer instruction, follow-up history capped at 2
  messages / 1200 chars and cleared when a new image is attached, and eager model preload after the
  app + model cache are ready (production/development only; smoke/test stay lazy). Benchmark numbers
  are recorded in `evaluation/outputs/desktop-speed-benchmark.json`; the shared mobile benchmark is
  `evaluation/outputs/mobile-speed-benchmark.json`.

The previous Daylights Optics pass is kept below as history:

### Historical — Daylights Optics pass (previous source)

The desktop surface used **Daylights Optics** — see
[`docs/DESIGN_SYSTEM.md`](DESIGN_SYSTEM.md). In brief: a 232px paper rail with
orange *New capture* and a real local seal; a topbar with page title and orange
*Quick scan*; a home built around one dark **instrument stage** (animated
aperture viewfinder + orange shutter bar); framed capture-intake sheet;
observation-sheet result view; 2-column contact-sheet History; open Activity
log; and modal/settings overrides with paper sheets, ink borders and bundled
Bricolage Grotesque + Instrument Sans. The 64px floating orb is redrawn as the
Daylight lens, and the 436px popup is compact **Field notes**: captured frame
pinned as a proof tile, orange→cobalt top rule, `You asked` / answer cobalt
rules, local footer, Copy/Open in app, rotating iris while reading, and the
same draggable header, non-focus-stealing `showInactive`, composer, Stop/Esc
and quick-scan gates described below. Light was the default for new stores;
Night Optics was optional. All behavior, IPC, focus rules, cache, storage,
sync, safe actions and packaging below are unchanged.

## 1. Floating quick scan + non-focus-stealing screen chat

- **Tray + global shortcut:** the app keeps a tray icon (Quick scan, Show
  LocalPilot Vision, Floating scan orb checkbox, Quit) and registers
  `Ctrl+Shift+Space` (Cmd+Shift+Space on macOS) as a global quick-scan
  shortcut. Registration/tray status is reported honestly in the UI
  (`shortcutRegistered`, `trayAvailable`); the orb/tray still work if the
  shortcut is taken by another app.
- **Floating orb window:** a separate 64×64 frameless, transparent,
  always-on-top, skip-taskbar `BrowserWindow` (`?surface=orb`) with
  `acceptFirstMouse`. It appears while another app is foreground and hides
  while the main LocalPilot Vision window is focused. Dragging moves the window
  through pointer-driven main-process cursor tracking (clamped to the display
  work area) and the position persists in `<userData>/orb-prefs.json`. A tap
  without movement starts a scan.
- **Capture without self-capture:** on scan the orb, chat and visible main
  window are hidden, the app waits 180 ms for the compositor, then calls the
  existing `capture:observe()` (`force: false`) pipeline. A 16×16 luminance
  signature/change cache reuses the cached temp frame for an unchanged screen;
  the chat header shows the real source, whether the cached frame was reused,
  and a small thumbnail of the captured frame (sent separately from streaming
  state so token updates stay tiny).
- **Small screen chat (`?surface=popup`):** a separate frameless, transparent,
  always-on-top, skip-taskbar window, width 436, auto-height clamped to 720,
  anchored beside the orb and clamped to the display work area:
  - **Does not steal keyboard focus while you work:** opening, updating and
    streaming use `showInactive()` and never call `focus()`. The answer appears
    and streams while the user keeps typing in the app underneath. Clicking the
    panel focuses it normally for interaction; clicking back to another app
    returns focus there. `acceptFirstMouse` lets the first click interact on
    macOS. Escape collapses only when the chat has focus.
  - **Multi-turn thread, not a one-shot card:** the panel shows the captured
    screen source, user question(s) and assistant answer(s) in an open
    hairline-threaded format. The turn state is held in a pure reducer
    (`electron/main/quick-overlay.ts`, `applyQuickOverlayUpdate`) driven by real
    model phases: loading → streaming → complete / error; retry resets only the
    failed turn; a follow-up appends a new turn; the top-level convenience
    fields stay synced with the latest turn. Older turns stay visible and the
    thread auto-scrolls only while the user is at the bottom.
  - **Always-ready follow-up composer:** once the first session is created, a
    compact input sits at the bottom of the chat. While the model is running it
    shows **Stop** and the input remains editable to draft the next question;
    when the answer completes, **Send / Enter** sends the follow-up with the
    captured image plus bounded conversation history. Empty input disables
    Send; Shift+Enter adds a newline.
  - **Real states per turn:** loading shows `Reading this screen`, the real
    VisionPsy2 loading message/progress bar (from `vision:status`) and spinner;
    streaming shows live local tokens with a caret and `Writing locally`;
    completion shows the full answer in 19px reading type; errors show the real
    message with **Try again** and **Open in app**.
  - **Quiet actions:** footer shows `On this computer · model · duration` with
    **Copy** (native clipboard via the safe copy action, briefly `Copied`) and
    **Open in app** (opens History at the saved session). Header has **Scan
    screen again** (new capture/session; hidden while busy) and Close. A real
    capture failure is a standalone `Could not finish` state with Try again and
    Close and no fake session.
  - **Draggable, remembered panel:** dragging the header uses pointer-driven
    main-process cursor tracking; the position is saved in `orb-prefs.json` and
    restored on the next scan, clamped to the display work area. **Stop** or
    **Close/Esc** cancels any active inference and collapses back to the orb.
  - **No focus stealing + cancellation gates:** the main renderer receives the
    captured observation after a short 40 ms handoff window; collapsing during
    the hidden capture delay/capture aborts before any popup or capture is
    created, collapsing before the handoff cancels it, and the initial analysis
    IPC carries `quickScanId` which main rejects if that scan is no longer
    active. So an immediate Escape/Stop never creates a session or starts model
    loading.
- **Real quick-scan data path:** the main renderer remains the local-store brain
  even while the main window is hidden. Main process sends the captured
  observation to it; it calls `files:persistCapture` which **copies** the cached
  temp capture into `attachments/<conversationId>/` so the change cache frame
  stays intact. It creates a `Screen scan` conversation (`understand` preset),
  attaches the image, runs the existing local `VisionEngine` with token
  streaming, saves assistant messages/runs and applies existing sync rules.
  Follow-ups add user messages and resend the captured image plus bounded
  conversation history; all turns live in the same History session.
- **Cancellation cleanup:** `quick.collapse()` clears the scan token, hides the
  chat and shows the orb again. If work was loading/streaming it calls
  `VisionEngine.cancel()`; the renderer removes the unfinished initial scan
  conversation/messages/attachment and deletes the copied local attachment, or
  removes the unfinished follow-up user message, so cancelled work does not
  leave junk in History/local data.
- **Close to tray:** closing the main window hides it instead of quitting
  (unless the app is actually quitting); the app stays in the tray with the orb
  available. Closing a scan started from the main window restores that window;
  closing one started from the orb leaves the orb. The engine is disposed
  gracefully on quit.
- **Theme sync:** the Home dark palette is mirrored to the chat state and floating panel; legacy light state is normalized to dark.

## 2. Open, cardless desktop workspace

- **Removed the old dashboard/chat shell:** no compact 430×680 assistant, no
  permanent chat composer, no visible `Understand / Read / Work` preset buttons,
  no topbar Observe/Compact clutter, no right context-column cards. The old
  `Composer`, `ChatWorkspace` and `ContextPanels` components were removed.
- **Slim navigation rail:** LocalPilot brand/home, New capture (`Ctrl+N`),
  Assistant / History / Activity, then quiet rows for Phone link, Handoff inbox
  and Settings, plus local-model status and save state. No boxed link cards.
- **Assistant home:** open editorial hero (`What do you see?`), one large
  circular **Quick scan** action (answer pops over the current app), quiet
  secondary actions (**Observe screen**, **Choose window**, **Attach image**),
  then three hairline-separated live rows: **Screen orb** (real on/off state and
  shortcut status), **Phone link** (real sync/auth/pause copy) and **Local
  model** (real loaded/loading/downloading/error state with Load/Download/Cancel
  actions and progress).
- **Capture intake:** observing a screen, choosing a window or attaching an
  image opens an editorial intake with a rounded preview, real capture/cache
  state, an optional question field (no permanent composer) and one primary
  **Analyze capture** action plus Discard/Attach/Observe/Change window tools.
- **Session/result view:** open typography without bubbles or nested cards:
  instruction with image previews, model metadata, 19px readable answer,
  quiet Copy/Save note actions (Edit answer UI removed in 0.1.2), legacy original-output reveal with a
  left rule, suggested-command copy block, real model loading/streaming state
  with elapsed time and Stop, inline error with Try again/Dismiss, and a
  **Follow up on this capture** button that reveals the follow-up form on
  demand (supports adding/pasting images and screen capture).
- **History:** open list of sessions with thumbnails, answer snippet, relative
  time and ready/incomplete state; hover/focus actions to send to phone or
  delete; selected session opens the same cardless Session view. Empty
  conversations (no messages/attachments) are pruned on store load and cancelled
  quick scans are rolled back, matching the mobile History/data cleanup.
- **Activity:** hairline list of live session events and persisted model runs,
  no panel cards.
- **Motion:** CSS-based view/reveal/popup easing, button/press transitions and
  orb ring motion, all disabled or shortened under `prefers-reduced-motion`.
  No timer-driven fake stages.

## 3. Desktop releases, slim packaging & OTA

**Current release:** `desktop-v0.2.0` is published on GitHub Releases at
<https://github.com/bolajiev/localpilot-vision/releases/tag/desktop-v0.2.0>
(manual download): `LocalPilot-Vision-0.2.0-Setup.exe` is **282,712,140 bytes
(282.7 MB)** and `LocalPilot-Vision-0.2.0-linux-x86_64.AppImage` is
**351,133,658 bytes (351.1 MB)**. GitHub Actions run
[`52739250182`](https://github.com/bolajiev/localpilot-vision/actions/runs/52739250182)
from commit `8311236` built Windows (3m39s), Linux (1m51s) and published the
release (49s). All release assets and the release page returned HTTP 200.
Record: `evaluation/outputs/desktop-release-0.2.0.json`.
`desktop-v0.1.3` remains available as the previous release.

### Why the first installer was ~700 MB

1. electron-builder detected the npm workspace root and collected **all workspace
   production dependencies**, including Expo / React Native from `apps/mobile`.
2. `@qvac/sdk` lists every audio/image/OCR/TTS/translation engine as direct
   dependencies, so all native engines (diffusion, OCR, NMT, ASR, TTS, VAD,
   `bare-ffmpeg`, etc.) were copied even though the desktop app only runs
   `llamacpp-completion`.
3. Native packages ship prebuilds for every OS/architecture (e.g. `bare-sidecar`
   alone had six ~45 MB binaries; many packages included Android/iOS/macOS/Linux/
   Windows prebuilds), and source maps/type declarations/extra Electron locales
   were included.

### Slim package (0.1.1)

`apps/desktop/scripts/package-desktop.mjs` stages an isolated build (outside the
workspace) before invoking electron-builder:

- copies the renderer, main/preload bundles and a tiny Bare worker
  (`electron/qvac-worker.mjs`) that registers **only `llmPlugin`**;
- copies only the `@qvac/sdk` runtime dependency closure available for the
  target platform, removing denied mobile/audio/image/OCR engines and
  `bare-ffmpeg` from both the tree and manifests;
- prunes every non-target `prebuilds/<os>-<arch>` directory across all runtime
  packages, removes `.map`/`.d.ts` files and unused SDK browser/mobile bundles;
- packages with `asar: false` so `bare-sidecar` and native addons can spawn real
  unpacked binaries from the package, limits Electron locales to `en-US`, and
  keeps the model outside the installer (`<userData>/models`).

Measured locally: the pruned Linux runtime is ~579 MB staged (488 MB of foreign
prebuilds and ~21 MB maps/types removed before packaging). The packaged Linux
app launches and loads the real VisionPsy2-850M model in 29.4 s from the slim
runtime (`PACKAGED_MODEL ready`). A **282 MB Windows / 351 MB Linux** download is
close to the practical floor while bundling the QVAC native fabric binary
(~290 MB on Windows) and Electron (~100 MB compressed). Going below that would
require downloading the QVAC native runtime pack on first run (like the 550 MB
model); that is not implemented and would need a hosted, signed runtime feed.

### Desktop OTA (automatic updates)

Mobile uses Expo Updates (EAS); Electron desktop updates use `electron-updater`
in packaged builds: the installed app fetches an HTTPS feed (`latest.yml` /
`latest-linux.yml` + installer/blockmap), verifies it and restarts. Dev builds
keep updates disabled.

**Desktop auto-update is still not live.** `apps/desktop/package.json` still has
the placeholder feed URL `https://updates.example.invalid/aura`, and releases are
manual GitHub downloads. To make desktop OTA live:

1. **Build on the target OS:** Windows x64 via the release workflow/package
   script (NSIS installer + `latest.yml`); sign with a Windows code-signing
   certificate. Linux uses AppImage + `latest-linux.yml`; macOS would need its
   own signed build. Models stay cached in `<userData>/models` across updates.
2. **Host the feed over HTTPS:** upload the installer, blockmap and `latest.yml`
   to stable HTTPS storage (S3/R2/Cloudflare, static host, or GitHub Releases)
   and replace the placeholder in `build.publish` or point clients via
   `AURA_UPDATE_URL`.
3. **Publish + verify:** packaged apps check on launch (`AURA_AUTO_UPDATE_CHECK=0`
   disables that), Settings shows check/download/restart status, and updates
   preserve local store + model cache.

## 4. Verification (Linux headless + Xvfb)

- `npm run lint` — pass.
- `npm run typecheck` — all workspaces pass.
- `npm run test` — **17 files / 130 tests** pass, including
  `tests/desktop-packaging.test.ts` (2 slim packaging invariants) and
  `tests/desktop-quick.test.tsx` (7 tests: orb tap vs drag; screen chat
  loading/progress/streaming/Stop/Escape; multi-turn thread, thumbnail, Copy,
  follow-up while busy, Open in app; real error retry/open/close; header drag +
  rescan; pure overlay thread reducer for scan/follow-up/error/retry; store
  prune), updated `tests/desktop-control-centre.test.tsx` (3 tests) and
  `tests/desktop-app.test.tsx` (4 tests including quick-scan event flow,
  follow-up with captured image, and cancelled-scan rollback).
- `npm run build` — Vite renderer + esbuild main/preload pass.
- `npm run smoke:desktop` — **19/19 checks pass** under Xvfb with Electron
  39.8.10:
  1. quick-scan Assistant shell loads (`What do you see?`, no preset buttons);
  2. renderer isolation + narrow preload surface (quick namespace incl.
     `getContext`/`beginPopupDrag`);
  3. local VisionPsy2-850M config; model cache state + dev auto-update disabled;
  4. session token non-persistence without OS keychain; IPC allowlist/error
     envelope checks without loading the model; safe note/multiline command;
  5. real screen observation and cached-frame reuse;
  6. orb window appears when the main window hides, is 64×64, always-on-top,
     shortcut registered and tray available;
  7. clicking the real orb triggers a capture attempt; the floating chat window
     appears with real capture error state, is always-on-top, 436px wide, and
     did **not** take focus (`BrowserWindow.getFocusedWindow()` is not the
     chat); Escape collapses back to the orb with zero junk sessions;
  8. a quick capture cancelled during the hidden capture delay settles cleanly
     back to the orb with zero sessions and the model unloaded;
  9. main window restore, seeded local store reload, History list + open session;
  10. open Assistant result view with no permanent composer/preset tags;
  11. Link phone modal; New capture returns home;
  12. History empty, intake + full-size photo preview, Activity, Settings local
      model diagnostics, single Home dark theme synced to the chat overlay;
  13. result view has Copy / Save note only (no Edit answer button);
  14. closing the main window keeps the app in the tray with the orb visible;
  15. zero console/page errors across all three windows.
- Screenshots written by the smoke (22/22 checks): `evaluation/outputs/desktop-control.png`
  (Home), `desktop-intake.png`, `desktop-preview.png`, `desktop-history.png`
  (History + session), `desktop-history-empty.png`, `desktop-result.png`
  (open session, no Edit), `desktop-activity.png`, `desktop-settings.png`,
  `desktop-night.png` (Home dark palette), `desktop-orb.png` (floating orb),
  `desktop-popup.png` (floating screen chat error state).
- Multi-turn chat loading/streaming/complete/follow-up/error/light layouts were
  inspected in the real built Electron popup window via renderer overlay
  updates; automated coverage is in jsdom tests (`desktop-quick`, `desktop-app`)
  and the smoke uses an injected capture failure to avoid loading the model.

### Not verified here

- Windows-native tray menus, transparent/frameless window rendering,
  always-on-top level, real global hotkey delivery while another app is focused,
  `showInactive`/`acceptFirstMouse` focus behavior, IME/fonts and installer
  packaging require a Windows host; only Linux/Xvfb Electron behavior was
  verified.
- Pointer-driven dragging of the orb/chat was tested through handlers + main
  process APIs, not with a real X pointer/Windows cursor across monitors.
- Real 850M inference through the quick screen chat was not run in smoke (it
  takes minutes); the same `VisionEngine` path is used and covered by existing
  evaluation + mocked App flow tests.
- Desktop auto-update/OTA is not live (manual GitHub release downloads only); the
  Windows packaged runtime was built by CI on `windows-latest` but not launched
  on a Windows host here. Linux packaged runtime did load the real model.
- Live Supabase pairing/sync/handoff remains unverified (no credentials/second
  device); mobile unchanged in this pass (no APK/OTA rebuild requested).
