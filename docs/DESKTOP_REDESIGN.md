# LocalPilot Vision — Desktop Quick-Scan Orb & Open Assistant

Scope: the Electron desktop app (`apps/desktop`). This pass moves the PC from
a boxed control-centre dashboard to the same product model as mobile: a
floating quick-scan orb, an answer popup over the current app, and an open,
cardless desktop workspace. Existing local inference, capture cache, sync,
handoff, model cache, safe-action, settings and History storage logic are kept.

## 1. Floating quick scan (Phase 1)

- **Tray + global shortcut:** the app keeps a tray icon (Quick scan, Show
  LocalPilot Vision, Floating scan orb checkbox, Quit) and registers
  `Ctrl+Shift+Space` (Cmd+Shift+Space on macOS) as a global quick-scan
  shortcut. Registration/tray status is reported honestly in the UI
  (`shortcutRegistered`, `trayAvailable`); the orb/tray still work if the
  shortcut is taken by another app.
- **Floating orb window:** a separate 64×64 frameless, transparent,
  always-on-top, skip-taskbar `BrowserWindow` (`?surface=orb`). It appears while
  another app is foreground and hides while the main LocalPilot Vision window is
  focused. Dragging moves the window through pointer-driven main-process cursor
  tracking (clamped to the display work area) and the position is persisted in
  `<userData>/orb-prefs.json`. A tap without movement starts a scan.
- **Capture without self-capture:** on scan the orb, popup and visible main
  window are hidden, the app waits 180 ms for the compositor, then calls the
  existing `capture:observe()` (`force: false`) pipeline. A 16×16 luminance
  signature/change cache reuses the cached temp frame for an unchanged screen;
  the popup header shows the real source and whether the cached frame was reused.
- **Floating answer popup:** a separate frame-less, transparent, always-on-top,
  skip-taskbar window (`?surface=popup`, width 436, auto-height clamped to
  720, anchored beside the orb and clamped to the display work area). It renders
  one open surface with a header, source, question and no nested cards:
  - **Loading:** `Reading this screen`, the real VisionPsy2 model loading
    message/progress bar (from `vision:status`), Stop, Esc/close.
  - **Streaming:** real local tokens streamed into the popup as they arrive;
    Stop cancels inference and collapses back to the orb.
  - **Complete:** full readable answer, quiet **Copy** (native clipboard via the
    safe copy action), **Ask follow-up** (inline field that reveals a single
    input on demand; sends the question with the captured image and session
    history), and **Open in app** (opens History at that saved session). A quiet
    footer shows `On this computer`, model id and real duration.
  - **Error:** real error text, **Try again** (retries analysis for a saved
    session, or re-captures when the capture itself failed), **Open in app**
    when a session exists, and Close. No invented states or fake timelines.
- **Real quick-scan data path:** the main renderer remains the local-store brain
  even while the main window is hidden. Main process sends the captured
  observation to it; it calls a new `files:persistCapture` IPC that **copies**
  the cached temp capture into `attachments/<conversationId>/` so the change
  cache frame stays intact (the old path moved/deleted the temp capture). It
  creates a single `Screen scan` conversation (`understand` preset), attaches
  the image, runs the existing local `VisionEngine` with token streaming, saves
  the assistant message and run, and applies existing sync rules. Follow-ups add
  a new user message and re-send the captured image plus bounded conversation
  history.
- **Escape / Stop collapse:** `quick.collapse()` clears the active scan token,
  hides the popup and shows the orb again. If the scan was still loading or
  streaming, it calls `VisionEngine.cancel()`; the renderer rolls back the
  unfinished scan (removes the conversation/messages/attachment and deletes the
  copied local attachment, or removes the unfinished follow-up user message) so
  cancelled scans do not leave junk in History/local data. A scan cancelled
  before the renderer claims it creates nothing at all.
- **Close to tray:** closing the main window hides it instead of quitting
  (unless the app is actually quitting); the app stays in the tray with the orb
  available. The engine is disposed gracefully on quit.
- **Theme sync:** the selected light/dark theme is mirrored to the popup overlay
  state, so the floating result follows the app's palette.

## 2. Open, cardless desktop workspace (Phase 2)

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
  quiet Copy/Save note/Edit answer actions, original-output reveal with a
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

## 3. Verification (Linux headless + Xvfb)

- `npm run lint` — pass.
- `npm run typecheck` — all workspaces pass.
- `npm run test` — **16 files / 126 tests** pass, including new
  `tests/desktop-quick.test.tsx` (5 tests: orb tap vs drag, popup
  loading/progress/streaming/complete/Copy/follow-up/Open in app/errors,
  store prune helper), updated `tests/desktop-control-centre.test.tsx` (3 tests:
  home/rows, observing + intake/cache states, session loading/streaming/error/
  result) and `tests/desktop-app.test.tsx` (4 tests: attach→fail→retry→edit,
  observe→intake cache reuse, quick scan via event → streaming overlay →
  History + follow-up with captured image, cancelled quick scan rollback).
- `npm run build` — Vite renderer + esbuild main/preload pass.
- `npm run smoke:desktop` — **19/19 checks pass** under Xvfb with Electron
  39.8.10:
  1. quick-scan Assistant shell loads (`What do you see?`, no preset buttons);
  2. renderer isolation + narrow preload surface (new `quick` namespace);
  3. local VisionPsy2-850M config; model cache state + dev auto-update disabled;
  4. session token non-persistence without OS keychain; IPC allowlist/error
     envelope checks without loading the model; safe note/multiline command;
  5. real screen observation and cached-frame reuse;
  6. orb window appears when the main window hides, is 64×64, always-on-top,
     shortcut registered and tray available;
  7. clicking the real orb triggers a capture attempt; the floating popup
     window appears over the app with a real capture error, is always-on-top
     and 436px wide; Escape collapses back to the orb with zero junk sessions;
  8. a successful quick capture cancelled before inference leaves zero sessions
     and the model unloaded;
  9. main window restore, seeded local store reload, History list + open session;
  10. open Assistant result view with no permanent composer/preset tags;
  11. Link phone modal; New capture returns home;
  12. Settings local model diagnostics; light/dark theme switch synced to popup
      overlay theme;
  13. closing the main window keeps the app in the tray with the orb visible;
  14. zero console/page errors across all three windows.
- Screenshots written by the smoke: `evaluation/outputs/desktop-control.png`
  (home), `desktop-result.png` (open session), `desktop-history.png`
  (History + session), `desktop-orb.png` (floating orb), `desktop-popup.png`
  (floating popup error state), `desktop-settings.png`, `desktop-light.png`.
- Real popup loading/streaming/complete actions are covered by React tests in
  `tests/desktop-quick.test.tsx` + `tests/desktop-app.test.tsx`; the smoke uses
  an injected capture failure to avoid loading the multi-minute local model.

### Not verified here

- Windows-native tray menus, transparent/frameless window rendering,
  always-on-top level, real global hotkey delivery while another app is focused,
  IME/fonts and installer packaging require a Windows host; only Linux/Xvfb
  Electron behavior was verified.
- Dragging the orb was tested through pointer/drag state handlers and main
  process API, not with a real X pointer/Windows cursor across monitors.
- Real on-device model inference through the quick popup was not run with the
  850M model in smoke (it takes minutes); the same `VisionEngine` path is used
  and covered by existing evaluation + mocked App flow tests.
- Live Supabase pairing/sync/handoff remains unverified (no credentials/second
  device); mobile unchanged in this pass (no APK/OTA rebuild requested).
