# Technical Decisions

Recorded as required by the build specification. Each decision lists the choice,
why, the trade-off, and the current verification status.

## D1 — npm workspaces, TypeScript source exports

- **Choice:** npm workspaces (`packages/*`, `apps/*`) with package `exports`
  pointing at source `src/index.ts`. No per-package build step for shared
  packages. Root lockfile committed. Root install documented with
  `--legacy-peer-deps`.
- **Why:** one language/schema source across Electron, Expo and Node/Vitest;
  changes to shared schemas/prompts apply everywhere immediately; fewer build
  artifacts.
- **Trade-off:** consumers must transpile workspace TS (Vite, Metro, tsx,
  Vitest all do); native Node packages cannot import shared packages without a
  loader. `--legacy-peer-deps` is needed because `@qvac/sdk` declares optional
  Expo/Electron/Bare peer dependencies spanning workspaces.
- **Status:** verified by lint/typecheck/test/build and Expo export.

## D2 — Zod schemas as the contract; local owner id

- **Choice:** all persisted/synced records validated by Zod in
  `@aura/schemas`; `LOCAL_USER_ID = 00000000-0000-4000-8000-000000000000` for
  local-only data; Supabase writes always use the authenticated user's id.
- **Why:** one source of truth for desktop, mobile, sync, RLS-aligned fields;
  local use works without an account.
- **Trade-off:** local data created before sign-in has a placeholder `userId`
  that the sync layer must not send as `user_id`; confirmed in `SupabaseSyncService`
  (server user id used for rows/storage paths).
- **Status:** schema tests cover validation, bounds, pairing URL round-trip,
  remote attachment stripping `localUri`, error shape.

## D3 — QVAC provider abstraction with injectable SDK boundary

- **Choice:** UI and services depend on `VisionProvider` (`packages/ai`), not
  `@qvac/sdk` directly. `QvacVisionProvider` is the only real adapter and
  accepts an optional `sdk` in tests. `VisionService` composes prompts, manages
  load/status/errors/cancel.
- **Why:** testable lifecycle, error mapping, cancellation, streaming, and
  metadata without loading native binaries in unit tests; easy to audit that
  no cloud provider is wired.
- **Trade-off:** test fakes exercise our adapter logic, not the native QVAC
  kernel; real inference is proven separately by `scripts/run-evaluation.ts`
  (real model, 3 cases, `evaluation/RESULTS.md`).
- **Status:** unit tests (`tests/ai.test.ts`), real evaluation (`qvac-eval.json`).

## D4 — Model selection and loading policy

- **Choice:** VisionPsy2-850M (Q4_K_M imatrix GGUF + Q8_0 mmproj) is the fixed
  primary model. Desktop loads local files from `.models/` (or env paths) when
  present, otherwise passes the SDK registry constant; mobile relies on the SDK
  registry constants (download on first use). 490M is a fallback **only** when
  `AURA_MODEL_ID=VisionPsy2-490M` is set explicitly; never auto-switched.
- **Why:** matches spec §5.3 and avoids silent quality changes. Downloaded file
  hashes match the SDK registry constants exactly.
- **Trade-off:** mobile first-run requires network access to fetch ~577 MB of
  model data via QVAC registry; offline-only mobile requires pre-provisioning,
  which was not tested on device.
- **Status:** 850M real inference verified on Linux CPU. 490M and mobile
  on-device inference not benchmarked/tested.

## D5 — Desktop puts QVAC in the Electron main process

- **Choice:** `VisionEngine` owns the provider in Electron main; renderer gets
  status/token events and request/response IPC only, with narrow validated
  inputs.
- **Why:** keeps native SDK and filesystem access out of the sandboxed renderer;
  enforces path allowlist and single in-flight request; allows cancellation and
  graceful unload on quit.
- **Trade-off:** streaming/content events are broadcast to the single window;
  main-process bundling must externalize `@qvac/sdk` and native modules
  (`asarUnpack` configured).
- **Status:** Electron smoke verifies isolation and request validation; real
  inference through the Electron UI not re-run in smoke (raw SDK evaluation).

## D6 — Local storage without native database dependencies

- **Choice:** desktop uses an atomic JSON file (`aura-store.json` under Electron
  `userData`, mode 0600) validated by Zod, with corrupt-file quarantine;
  attachments in `attachments/<conversationId>/`, notes in `notes/`; temp
  captures in `aura-desktop-temp`. Mobile uses Expo 58 `File`/`Paths` under
  `Paths.document/aura/` with the same validation approach.
- **Why:** local-first, inspectable, zero native DB build risk for the hackathon;
  small data volumes (text + image file references).
- **Trade-off:** no indexed queries or multi-process concurrency; whole-store
  writes. Adequate for MVP, not for large archives.
- **Status:** unit/UI tests and Electron smoke verify persistence and clearing;
  mobile file storage typechecks and bundles (not run on device).

## D7 — Session token storage is honest about OS capability

- **Choice:** desktop uses Electron `safeStorage`; on Linux, `basic_text`
  backend is explicitly treated as **not** secure, so tokens remain in memory
  only and the UI/config reports `persisted: false` / `secureStorageAvailable:
  false`. Mobile uses `expo-secure-store` and reports failure rather than
  writing plaintext.
- **Why:** spec requires secure local token storage and no false security
  claims.
- **Trade-off:** on headless/plain Linux without a secret service the user must
  sign in again each launch.
- **Status:** smoke run on headless Linux verified no `session.bin` file and
  in-memory behavior; Windows DPAPI/macOS Keychain not tested.

## D8 — Cross-device sync and conflict rules

- **Choice:** sync conversation text/metadata via Supabase Postgres + RLS;
  attachments are metadata references until the user explicitly shares an image
  (service-layer `{confirmed:true}`, private bucket, 60 s signed URLs). Merge
  messages append-only; same-id human edits compare `editedAt` (newer wins;
  equal timestamps keep server copy deterministically and report a conflict);
  conversation metadata chooses newer `updatedAt`; remote rows are only written
  under the authenticated user id. Handoffs are rows polled by targets
  (desktop 6 s while signed in + sync enabled, mobile 15 s) plus text sync; no
  real-time guarantee claimed.
- **Why:** avoids lost edits, preserves originals, matches spec §7.
- **Trade-off:** polling rather than Realtime subscriptions (simpler and works
  where Realtime is blocked); `SyncOutbox` exists as a tested primitive but is
  not yet wired/persisted in clients, so users retry via Sync now/Pull after a
  visible error; attachment downloads are on demand, so unshared images show as
  unavailable on other devices.
- **Status:** merge/consent/outbox/RPC wrappers unit-tested; SQL/RLS static
  tests. Live Supabase flows not verified (no project/credentials/second device).

## D9 — Pairing token design

- **Choice:** `aura://pair?...` deep link/QR carries only session id, one-time
  random token, source device id, expiry (5 min). Server stores SHA-256 hash
  only, enforces single use, expiry, source≠target, revoked-device checks, and
  rate-limits creation (≤10 per 5 min per user). RPCs are `security definer`
  with execute restricted to `authenticated`.
- **Why:** QR codes can be photographed; no permanent tokens/service keys in
  the payload; server-side validation and throttling.
- **Trade-off:** genuine device binding still relies on each device having the
  same authenticated account; token exchange requires network.
- **Status:** unit + static SQL tests; live scan/prebuild path unverified on
  device.

## D10 — Preload errors reject with a plain envelope

- **Choice:** Electron's `contextBridge` strips custom properties from Error
  objects (verified live: only `message` survives). The preload therefore
  rejects IPC error envelopes with a frozen plain `{__auraError, error}` object;
  renderer `getErrorInfo()` decodes it (and also supports direct `.aura` shapes
  used by tests) into `{message: userMessage, code, retryable}`.
- **Why:** preserves error codes/retryability/cancellation across the bridge
  without leaking internal messages to users.
- **Trade-off:** direct consumers of `window.aura` do not get `Error` instances;
  they must use `getErrorInfo`. The Electron smoke test asserts the envelope
  shape and user-facing messages.
- **Status:** unit test (`tests/core.test.ts` renderer error helper) and
  Electron smoke check.

## D11 — Prompt presets and history policy

- **Choice:** versioned prompt templates (`understand.v1`, `read.v1`, `work.v1`)
  in `packages/core`; each rule bullet is one line (matching the spec text and
  the evaluation run); `buildPrompt` appends `User question:` + trimmed question.
  History passes bounded prior **text** turns (up to 16 turns / 12k chars per
  turn at desktop IPC; `buildModelHistory` bounds in core) plus current image
  attachments; prior images are not re-sent automatically — the user explicitly
  attaches an image for a visual follow-up. On-screen text is explicitly treated
  as untrusted in prompts.
- **Why:** consistent behavior across clients and evaluation; avoids unbounded
  KV-cache growth and accidental re-use of unrelated private images.
- **Trade-off:** pure visual follow-ups ("what about the left one?") require
  re-attaching an image unless the model can answer from prior text; structured
  JSON extraction is offered as a helper prompt, not forced on every natural
  language answer.
- **Status:** prompt tests; evaluation prompts verified byte-identical to
  `buildPrompt` output for all three cases.

## D12 — Safe actions

- **Choice:** allowlist only `copy_text`, `save_note`, `copy_suggested_command`
  (plus policy metadata for `open_user_selected_file`, not exposed as an action
  in the desktop IPC). Copying a single-line suggested command never executes;
  multiline/empty payloads are rejected. Every action requires explicit
  confirmation and preview. No shell, automation, file deletion outside app
  temp/attachments, or network action is exposed.
- **Why:** spec §9.2 and non-negotiable rule 7.
- **Trade-off:** "copy a command even if it looks destructive" is allowed by
  policy because copying is not execution; the UI labels it clearly ("copied
  only, never run"). Unit tests document this.
- **Status:** policy/extraction unit tests, UI tests, Electron smoke tests
  (note save + multiline command rejection).

## D13 — Visual design and accessible modals

- **Choice:** polished black-and-white visual system using `--aura-*` tokens
  (near-black ink default with white accent, light paper theme with black
  accent, grayscale semantic tones; no hue-dependent status signalling — labels
  and icons always accompany state). Custom portal-based `Modal` with focus
  trap, Escape handled only by the top-most dialog (`modalStack`), focus
  restoration, backdrop close, and autofocus on the confirm action; mobile
  custom state navigation with bottom tabs Chats/Devices/Settings and Android
  back handling. Destructive buttons use an outlined monochrome treatment.
- **Why:** both platforms share tokens and interaction patterns without
  incompatible heavy UI-kit dependencies; desktop dialogs remain keyboard
  accessible.
- **Trade-off:** no third-party accessibility audit; automated UI tests cover
  focus/Escape/labels, not screen-reader traversal on physical devices.
- **Status:** Testing Library tests; Electron screenshots inspected.

## D14 — Evaluation harness uses committed runner and real SDK

- **Choice:** `scripts/run-evaluation.ts` calls `@qvac/sdk` directly (dynamic
  import so tsx works with the SDK's package exports and dry-run stays
  side-effect free) with the app's `buildPrompt` presets and explicit model
  config, writing JSON with environment, hashes, outputs, timings and stats.
  A separate ad-hoc capture produced identical text; the committed runner was
  then executed end-to-end (12 m 12 s) and its artifacts are reported.
- **Why:** reproducible, no mocks, machine-readable evidence; avoids using the
  provider's fixed `predict` default by passing per-case `predict` budgets.
- **Trade-off:** it does not drive the Electron UI; UI-level behavior is covered
  by tests/smoke. CPU-only shared vCPU inference is slow (median 247 s/case) and
  does not represent optimized desktop/mobile hardware.
- **Status:** runner executed successfully (exit 0); results in
  `evaluation/outputs/qvac-eval.json` and `evaluation/RESULTS.md`.

## D15 — Exposure of account deletion and mobile native build

- **Choice:** account deletion is an Edge Function + `delete_own_data` RPC; no
  client button calls the Edge Function yet (documented curl/README path).
  Clients provide local clear, per-conversation delete, and device revocation.
  Mobile dependencies include QVAC's Expo peers (`expo-device`,
  `expo-build-properties`, `react-native-bare-kit`) and the `@qvac/sdk/expo-plugin`
  config plugin for native prebuilds.
- **Why:** deletion requires server credentials and user JWT; a manual path
  keeps service-role keys out of clients.
- **Trade-off:** UX gap for account deletion; mobile native build not verified
  in this Linux-headless environment.
- **Status:** Edge Function code committed (not deployed/tested live); Android JS
  export verified.

## D16 — Expo EAS/OTA builds, desktop auto-update and persistent model cache

- **Choice:** mobile uses EAS Build profiles (`preview` APK, `production` AAB)
  plus `expo-updates` (enabled through `app.config.js` when `EXPO_UPDATES_URL`
  and `EAS_PROJECT_ID` are set) with `runtimeVersion.policy = appVersion` and a
  manual check/reload card in Settings. Desktop uses `electron-updater` in
  packaged builds (`AURA_UPDATE_URL` or `app-update.yml`; launch check unless
  `AURA_AUTO_UPDATE_CHECK=0`) with check → download → restart/install in
  Settings. Models are not bundled in installers; `ModelManager` downloads
  pinned GGUFs once into `<userData>/models` with SHA-256 verification and
  resolves env → cache → legacy resources → dev. Mobile relies on QVAC's
  `Paths.document` `.qvac` cache, untouched by OTA updates or AURA's clear
  local data.
- **Why:** JS/UI changes ship without store rebuilds on Android; desktop users
  get shell updates without manual reinstall; the ~550 MB model is fetched at
  most once and survives both update paths. Desktop keeps CSP/preload isolation
  with no remote HTML loading.
- **Trade-off:** OTA works only for JS changes within the same runtime version;
  native changes need a new build/bumped version. Desktop still needs a new
  packaged release per shell change (published to a feed; signing/hosting are
  user responsibilities). Model downloads need network once; QVAC registry
  fallback remains if the user skips the in-app download. Live EAS/feed flows
  were not testable here (no accounts/hardware/signing); unit tests cover
  ModelManager cache/verify/cancel/reuse and dev smoke verifies the IPC/disabled
  state.
- **Status:** `tests/model-manager.test.ts` (5 tests), typecheck, build, desktop
  smoke 11/11, Expo config (with/without OTA env) and Android export pass;
  live `eas build`/`eas update`/packaged auto-update not executed.

## D17 — Mobile UI redesign: one monochrome design system

- **Choice:** consolidated mobile styling into `apps/mobile/src/theme.ts`
  (monochrome colors, named type ramp, 4-pt spacing scale, radius/layout/motion/
  elevation tokens) and `components/ui.tsx` primitives (AppText, AppButton,
  IconButton, Group/Row/Separator lists, ScreenHeader/SectionHeader, Banner,
  Badge, Field, ProgressBar, PresetBar, BottomSheet/ConfirmSheet, ToastStack).
  Replaced letter/text glyphs with Ionicons (`@expo/vector-icons`), added
  `react-native-safe-area-context` for inset handling, converted per-item cards
  into grouped lists, unified all modals in one BottomSheet, made the tab bar an
  icon+label accessible bar, redesigned every screen (Welcome, Chats,
  Conversation/MessageBubble, Devices/Auth/Pairing, Settings) and the composer.
  Added two dependencies only where necessary (icons, safe areas); skipped
  Reanimated/Worklets, @expo/ui, expo-haptics and an expo-router rewrite to keep
  native risk and scope down. Purposeful motion uses core `Animated` on the
  native driver (toast enter/exit, indeterminate progress) plus native Modal
  slide and Pressable feedback.
- **Why:** the baseline had 143 raw font sizes, 198 raw spacing literals, 55 raw
  radii, three bespoke modals, no icon family and card-stack clutter. The new
  system makes every screen consistent, accessible, and auditable (0 raw hex/
  font-size/radius/shadow escapes; 9 static design-system tests).
- **Trade-off / verification:** native module additions require a new native
  build, so the mobile version was bumped to 0.2.0 / versionCode 2 with its own
  `runtimeVersion` 0.2.0. D18 below then makes the same JS bundle compatible
  with the old 0.1.0 preview binary too (optional safe-area adapter) and
  publishes it to both runtimes over OTA. Screenshots were rendered through a
  temporary react-native-web preview harness (actual RN component code,
  headless Chromium, 390×844) because Expo Simulators requires a paid EAS plan
  and no physical device was attached; real-device visual/keyboard/gesture
  verification remains in `docs/UI_AUDIT.md` §8. Final `expo export`, local
  prebuild and EAS preview build (0.2.0) validate build compatibility; all 99
  tests and lint/typecheck pass.

## D18 — OTA-first delivery for every JS/UI change across installed runtimes

- **Choice:** route every safe-area inset read through
  `apps/mobile/src/components/safe-area.tsx`, which checks
  `TurboModuleRegistry.get('RNCSafeAreaContext')`, lazily loads
  `react-native-safe-area-context` only on binaries that contain it, and uses a
  JS fallback (Android `StatusBar.currentHeight` top + 16 dp bottom) on the
  older 0.1.0 preview APK. `app.config.js` accepts `AURA_RUNTIME_VERSION` for
  OTA publishing; `app.json` lists `extra.aura.otaRuntimes:
  ["0.1.0", "0.2.0"]`; `scripts/publish-ota.mjs` (wired to
  `npm run eas:update:preview -w @aura/mobile`) publishes the current committed
  bundle once per runtime to the `preview` branch. Added static/config tests
  (`tests/mobile-design-system.test.ts`, `tests/mobile-ota.test.ts`).
- **Why:** the user wants the redesign and future changes delivered over the
  air without manually reinstalling an APK. The 0.1.0 binary already contains
  `ExpoFontLoader` and `ExpoAsset` (Expo SDK 58) for Ionicons; only
  `react-native-safe-area-context` was missing, so making it optional and
  publishing explicitly to runtime `0.1.0` lets existing installs receive the
  redesigned bundle. 0.2.0+ binaries keep native insets.
- **Trade-off / verification:** native code/dependency changes still require a
  new build and bumping the app version/removing incompatible old runtimes from
  `otaRuntimes`; while 0.1.0 is supported, future changes must stay JS-only and
  must not import native modules directly. 0.1.0 fallback insets are
  approximate (status bar height + 16 dp bottom). Published OTA groups
  `ba830890-4eef-46cc-8b50-ba3d0b28a910` (runtime 0.1.0) and
  `4372acdc-d2fd-494b-9929-3ca812a9cef4` (runtime 0.2.0) from commit `5d639cf`;
  Expo Updates manifest endpoint returned HTTP 200 with matching update IDs for
  both runtimes. On-device fetch/apply still requires a physical Android phone.

## D19 — Everyday-user chat simplification + faster answers

- **Problem:** after the first redesign, user feedback said the chat was
  text-heavy/technical for non-technical people and answers took too long even
  with the model loaded.
- **Root causes:** mobile inference requested `imageMaxTokens: 1024` and up to
  `predict: 640` tokens with no length instruction; follow-up turns sent up to
  10 messages / 5000 chars of history that QVAC re-prefilled every request
  (`cacheTokens: 0`); the waiting UI showed a long stale "first analysis loads
  the model" paragraph and exposed model/timing metadata everywhere.
- **Choice:** simplify primary screens (single-CTA Welcome, minimal Chats,
  plain chat header with `⋯` options sheet, photo-first empty chat with
  Choose/Take buttons and plain Photo/Document/Screen labels, photo-only send
  with default questions, icon-only answer actions, compact Settings/Devices),
  and tune mobile inference in `src/lib/vision-config.ts`: `ctxSize 4096`,
  `imageMaxTokens 512`, `predict 160`, a 2–3 sentence/<60-word instruction,
  follow-up history `{maxMessages: 2, maxChars: 1200}` and no history when a
  new photo is attached. Waiting UI uses one plain line, live timer and
  progress bar only while loading.
- **Trade-off / verification:** shorter answers trade detail for speed (the
  user can ask a follow-up for more); real-device timing remains unverified
  (no phone attached). Static/behavior tests lock the budget and UI copy;
  rendered screenshots are in `docs/ui-audit/simplified/`; `npm run verify`
  passes 11 files / 99 tests. Published OTA to runtime 0.1.0 and 0.2.0 with the
  existing dual-runtime script so no APK reinstall is needed.

## D20 — LocalPilot Vision desktop control centre + linked mobile companion

- **Choice:** replaced the desktop chat shell (sidebar + chat workspace) with a
  control centre: compact control rail (Control Centre / Activity /
  Conversations / Companion link / Handoff inbox / Settings / model status),
  active-task stage rail driven by real states (`Observe screen` →
  `Understand` → `Result`), screen-awareness panel with 16×16 perceptual change
  detection and cached capture reuse (`capture:observe`), structured result
  panel, session activity feed, persisted model-run history, and a real compact
  always-on-top window mode with global shortcut (`Ctrl+Shift+Space`). Shared
  LocalPilot Vision visible branding and pairing copy across desktop + mobile;
  mobile bottom tabs are one inset bordered bar with a raised active pill.
  Internal package/bundle IDs, deep-link scheme and data paths stay `AURA` /
  `aura` for upgrade compatibility.
- **Why:** user direction changed the product from a generic AI chat client to a
  desktop-resident computer assistant for non-generic workflows; the existing
  UI communicated chat, hid screen awareness, and never reused screen context.
  Real screen-change caching cuts redundant capture work without adding a new
  native dependency; compact mode + global shortcut keep the assistant present
  without occupying the screen. Voice, OCR-first extraction and OS automation
  are not present in the repo and were not faked; they remain a clearly-scoped
  next phase (QVAC exposes `ggml-ocr` / Whisper plugins for real implementations).
- **Trade-off / verification:** verified by Vite/esbuild build, lint, typecheck,
  13 files / 106 tests, and 16/16 Electron smoke checks under Xvfb at
  `1360×880` + compact `430×680`; screenshots in `evaluation/outputs/desktop-*.png`
  and audit in `docs/DESKTOP_REDESIGN.md`. Native Windows rendering, IME,
  global-hotkey and packaged installer behavior remain unverified on Linux.
  (The compact 430×680 window mode and boxed control-centre presentation were
  later replaced by D25's floating orb/popup and open Assistant shell.)

## D21 — Capture-first mobile companion (no chat shell)

- **Choice:** restructure `apps/mobile` from a chat tab/conversation/bubble/
  composer UI into **Assistant / History / Settings**. Assistant is a capture
  workspace (Take photo, Choose image, plain Photo/Document/Screen selector,
  Desktop link card with direct QR scanner for signed-in configured users,
  recent result cards). Session screen uses structured Evidence/Instruction/
  Result cards, an intake form panel for the first image, a real processing
  card with Stop, and a follow-up bottom sheet instead of a persistent chat
  input; History is a secondary thumbnail + result-snippet list; Devices
  becomes a back-navigable `Desktop link` sub-screen. Chat terminology in
  visible copy is replaced with capture/session/result language.
- **Why:** the prior mobile simplification fixed copy density but still looked
  and behaved like a messaging app; the product is a screen/visual assistant
  companion that links to the desktop control centre. Capture-first makes the
  primary action obvious, gives result cards breathing room, removes the
  persistent composer/bubble pattern, and keeps linking one step away.
- **Trade-off / verification:** larger JS-only screen restructure (new
  `AssistantScreen`, `HistoryScreen`, `SessionScreen`; old `ChatsScreen` and
  `ConversationScreen` removed) while keeping `useAuraMobile` business logic
  and all data flows. Verified by mobile typecheck/lint/Vitest and 8 rendered
  RN Web screens at 390×844 @2x (`docs/ui-audit/mobile-control/`); published
  over OTA to runtime 0.1.0 (`01a293b5-cc68-73d7-b2cd-cd04c0b2df22`) and 0.2.0
  (`01a293b7-e1e1-771c-a417-ac5cc0bbfb76`); manifest HTTP 200 verified for both.
  Physical Android visual/keyboard/gesture checks remain pending hardware.

## D22 — Android Screen orb (floating bubble + MediaProjection capture)

- **Choice:** add a local Android Expo module `apps/mobile/modules/aura-screen-orb`
  with an `AuraScreenOrbModule` bridge, a foreground `AuraScreenOrbService`
  (`foregroundServiceType="mediaProjection"`), a canvas-drawn monochrome
  `OrbOverlayView` (tap to scan, drag to move), a notification **Turn off**
  receiver and a process-local runtime bridge. The user grants **Display over
  other apps** and Android screen-capture consent through `ScreenOrbSheet`
  (Assistant and Settings cards). While the orb is on and another app is
  foreground, a tap hides/removes the orb window first, waits for a post-hide
  `ImageReader` frame, saves a JPEG under app cache, and launches the singleTask
  activity with `ACTION_SCREEN_SCAN`; JS consumes the pending scan once and
  creates a `work`/`Screen scan` session that immediately runs the existing
  local VisionPsy2 pipeline. Follow-ups reuse the existing bottom-sheet form.
  JS loads the native module optionally only on Android, so older OTA binaries
  (`0.1.0`, `0.2.0`) still load the UI and show an honest unavailable notice.
- **Why:** the mobile product is a screen-aware companion, and the previous
  in-app capture flow still required opening LocalPilot and choosing an image.
  A Shazam-style floating button makes “explain what's on my screen” a one-tap
  action from any app while keeping inference local and avoiding a persistent
  chat shell. Using a single consented projection session makes taps instant
  without repeated system dialogs; removing the orb window before reading the
  frame keeps the orb out of the evidence screenshot.
- **Trade-off / privacy:** requires new native code and permissions, so it
  cannot ship over OTA to existing binaries; the app version/runtime is bumped to
  `0.3.0` (`versionCode 3`) and a new APK is needed. Keeping a projection
  session alive means Android's persistent foreground-service notification and
  system privacy indicator stay visible while the orb is on; no frame is read
  until the user taps. Setup uses real system permission screens and Android's
  screen-capture consent, never credentialless or fake pairing/consent. No
  AccessibilityService or new third-party native SDK is added.
- **Verification:** mobile typecheck/lint and `npm run verify` pass
  (14 files / 113 tests), local Gradle `:aura-screen-orb:compileDebugKotlin`
  and `:app:processDebugMainManifest` build successfully (merged manifest has
  all permissions/service type), and 16 RN Web harness screens/interactions at
  390×844 @2x are in `docs/ui-audit/mobile-screen-orb/` with documentation in
  `docs/SCREEN_ORB.md`. Physical-device overlay/MediaProjection/notification
  behaviour and the new APK/OTA apply remain pending hardware (no device
  attached). EAS preview APK build `6feebb7d-159a-4497-a510-65c8468cffde`
  finished (versionName 0.3.0 / versionCode 3, 208 MB, SHA-256
  `56a31f90…9619`, `aapt2`-verified permissions/service/receiver) and the
  triple-runtime OTA publish (commit `e150b0a`) is live for runtimes `0.1.0`
  (`01a2941a-619b-703d-b594-2adea562e6f0`), `0.2.0`
  (`01a2941c-6798-713d-8985-ed45abd64bdb`) and `0.3.0`
  (`01a2941e-93b1-7e3a-8c37-95c657ce01d6`) with manifest HTTP 200 for all three;
  details are in `docs/UPDATES.md` and `docs/SCREEN_ORB.md`.

## D23 — On-screen answer sheet + cardless editorial mobile UI

- **Choice:** replace the 0.3.0 “orb opens LocalPilot Vision” scan flow with a
  native bottom result sheet shown over the current app (`ResultOverlayView` in
  `apps/mobile/modules/aura-screen-orb`). On tap, the foreground service removes
  the orb, captures one frame, shows the sheet in a real loading state and emits
  `onScreenScanReady` without launching the Activity. JS (`startScreenOrbScan` →
  local VisionPsy2 with `overlay: true`) runs inference in the background and
  streams real loading/streaming/complete/error states to the sheet via
  `updateResultOverlayAsync`. The sheet is a single open monochrome surface
  (no nested cards/tags) with a grab handle, top-right chevron, **drag down to
  dismiss** (threshold/fling with spring-back), native clipboard **Copy** and
  **Open in LocalPilot** (saves the session id; JS consumes it once to navigate).
  Closing the sheet restores the orb; `0.4.0` exposes
  `overlayResultSupported` so `0.3.0` binaries keep the old open-the-app
  fallback and `0.1.0`/`0.2.0` show the unavailable notice.
  At the same time, the mobile UI was moved away from chat/card boxes:
  **Assistant** loses Recent results (History tab is next to it), loses the
  Photo/Document/Screen tag control and boxed panels, and becomes an open
  editorial layout (What do you see? hero, one large white circular Take photo
  action, quiet library action, borderless Screen orb and Desktop link rows).
  **Session/MessageBubble** loses chat bubbles, Instruction/Result boxes and
  preset tags: empty state uses open type + a big camera action; intake is a
  rounded edge-to-edge preview + optional “Ask anything” field; results stream
  as open 19/28 `answer` typography with quiet Copy/Share/Edit actions; History
  is an open hairline list; ScreenOrbSheet's permission checklist is borderless.
  Interaction inspiration came from Shazam (single circular action, bottom
  result sheet, drag down), Google Lens/Circle to Search (answer sheet over the
  current screen) and editorial AI answer layouts (Perplexity/Arc Search: open
  type, hairlines, no chat-card boxes); no third-party assets/brands were used.
- **Why:** user feedback: the orb must not send them back into the app to read
  an answer, needs a Shazam-like popup with drag-down close, Recent results are
  redundant with History, Photo/Document/Screen tags are noise, and boxy chat
  cards feel wrong for a visual assistant. The answer sheet keeps the user in
  context; the cardless UI makes images and answers the focus.
- **Trade-off / risks:** the answer sheet requires new native code, so a new
  APK/runtime `0.4.0` (`versionCode 4`) is needed; background inference depends
  on the foreground-service process/JS runtime staying alive (module
  `OnDestroy` stops the service if the task/JS is torn down so there is no
  answerless ghost orb). Follow-up questions are not typed inside the sheet yet;
  `Open in LocalPilot` opens the saved session where the existing follow-up
  sheet is available. The native overlay/drag and paused-Activity inference
  behaviour remain unverified without a physical phone.
- **Verification:** `npm run verify` passes (14 files / 115 tests); local
  Gradle `:aura-screen-orb:compileDebugKotlin` passes for 0.4.0; expo export
  bundles 1150 modules (19 MB); 18 RN Web renders are saved in
  `docs/ui-audit/mobile-orb2/` with zero app errors; docs in
  `docs/SCREEN_ORB.md`. EAS preview APK `dd11df86-81b2-40df-aebd-b1aac77121b3`
  finished (`0.4.0`/versionCode 4, 208 MB, SHA-256
  `1a9870bb…927a`, `aapt2`-verified permissions/service/receiver). Quadruple
  OTA publish (commit `d1333b4`) succeeded for runtimes `0.1.0`
  (`01a29486-164a-7e8b-a4fc-e9b8d6271eb8`), `0.2.0`
  (`01a29488-4cde-7d7a-986b-74e6ee39a701`), `0.3.0`
  (`01a2948a-731e-744b-a644-41afbd24b03c`) and `0.4.0`
  (`01a2948c-e54a-7156-8c76-0b26f0085a10`) with manifest HTTP 200 for all four;
  details in `docs/UPDATES.md` / `docs/TEST_PROTOCOL.md`. Physical-device
  testing remains pending hardware.

## D24 — Motion polish and cancelled-capture cleanup (OTA only)

- **Choice:** keep Assistant mounted while the system camera/library is open and
  only navigate into the session after an image is returned; cancelling leaves
  the user on Assistant and discards the empty holder session. Added a JS-only
  motion kit (`components/motion.tsx`): `PressableScale` spring feedback for
  the capture circles/rows/list items, `ScreenTransition` two-layer
  fade/slide/push/pop/cross-tab transitions with StrictMode-safe state,
  `Reveal` for intake/messages/processing content, and a sliding animated active
  tab pill in `BottomTabs`; all respect Android Reduce Motion. Local storage
  load sanitization prunes empty conversations (no messages/attachments) and
  saves the cleaned store; failed orb/screen sends also discard their empty
  holder.
- **Why:** user feedback after 0.4.0: transitions felt abrupt (especially
  tapping the photo icon), and cancelled captures left junk in local data /
  History. Holding the origin screen until an image arrives removes the blank
  “New capture” flash and the orphan records.
- **Trade-off / verification:** no native change and no APK rebuild; JS bundle
  remains compatible with runtimes 0.1.0–0.4.0. `npm run verify` passes
  (15 files / 119 tests); RN Web harness re-rendered the screens/tabs with
  motion values and StrictMode enabled. Published OTA on explicit user request
  (commit `0a83061`) to all four runtimes; manifest lookup HTTP 200 for all
  four. Device feel (native frame pacing/physics) remains pending hardware.

## D25 — Desktop quick-scan orb, floating answer popup and open Assistant

- **Choice:** replace the desktop compact 430×680 control-centre mode and
  permanent chat composer with three surfaces: (1) a 64×64 frameless,
  transparent, always-on-top, skip-taskbar orb window shown while another app
  is foreground; (2) a 436px frameless always-on-top answer popup window that
  shows real loading (VisionPsy2 status/progress), streamed tokens, complete
  answer actions (Copy / Ask follow-up / Open in app) or real errors, and
  collapses back to the orb on Esc/Stop; (3) the existing main window
  restructured into an open, cardless Assistant / History / Activity workspace.
  Or use the tray icon and global `Ctrl+Shift+Space`/`Cmd+Shift+Space`
  shortcut; closing the main window hides to tray.
- **Data path:** main process hides the orb/popup/main window for 180 ms before
  `capture:observe()` so UI is not in the screenshot, then sends the real
  observation to the hidden-but-alive main renderer. The renderer keeps sole
  ownership of local store writes, creates a `Screen scan` session, calls a new
  `files:persistCapture` IPC (copies the cached temp frame so the screen-diff
  cache stays reusable), runs the existing local `VisionEngine` with streaming
  tokens, mirrors loading/streaming/complete/error to the popup through a
  scan-token claim/update IPC bridge, and supports follow-up analysis with the
  captured image + history. Collapsing during work cancels inference and rolls
  back the unfinished conversation/messages/attachment; empty conversations are
  also pruned on store load.
- **Why:** user direction after mobile: PC should have the same ambient
  quick-scan gesture (orb + popup, no app switching and no boxy chat shell),
  while keeping one local data/sync path and real state. The popup is the
  desktop counterpart of the mobile result sheet; the open Assistant matches
  mobile's editorial layout (no preset tags/composer/cards).
- **Trade-off / limits:** requires ~3 Electron renderers (main + hidden orb +
  popup). Windows-native transparency/tray/hotkey/focus behavior cannot be
  verified on this Linux/Xvfb host; real 850M inference through the popup was
  not run in smoke (injected capture failure avoids loading the model), but the
  App quick-scan event → streaming overlay → History/follow-up flow and
  rollback are covered in jsdom tests. Linux/Xvfb smoke passes **19/19**; full
  suite passes **16 files / 126 tests**; docs in `docs/DESKTOP_REDESIGN.md`.
- **Status:** implemented and verified by lint/typecheck/tests/build + Electron
  Xvfb smoke/screenshots (`evaluation/outputs/desktop-{control,result,history,orb,popup,settings,light}.png`).

## D26 — Desktop floating screen chat (non-focus-stealing, multi-turn) + desktop OTA path

- **Choice:** evolve the floating answer popup into a small **screen chat**
  (`?surface=popup`) shown with `showInactive()` and `acceptFirstMouse` (never
  calling `focus()` on show/update) so opening/streaming does not steal keyboard
  focus from the app the user is working in. It keeps a compact multi-turn
  thread in main-process state via a pure reducer
  (`electron/main/quick-overlay.ts` — loading → streaming → complete/error per
  turn, follow-up appends, retry resets only the failed turn), with a
  one-line follow-up composer at the bottom that remains available after the
  first session exists and stays editable for drafting while the model runs
  (Stop while busy, Send when complete). The panel is dragged by its header
  using main-process cursor tracking with position persisted in
  `orb-prefs.json`, shows a captured-frame thumbnail via a separate
  `quick:context` event (not repeated in token updates), and has header
  **Scan screen again** / Close controls. Stop/Close/Esc cancels active work and
  collapses to the orb; cancellation during the hidden capture delay/capture
  aborts the capture, cancellation before the 40 ms renderer handoff cancels it,
  and the initial `vision:analyze` carries `quickScanId` which main rejects if
  the scan is no longer active — no immediate cancel starts model loading or
  creates a session.
- **Why:** user asked for the PC to match the mobile overlay button and go
  further: a small chat over other apps where they can watch the answer stream
  and still interact with other apps on the PC. Taking focus or blocking the
  desktop would defeat that; one-shot inline follow-up boxes would turn a
  conversation into a dead end. The chat stays open, draggable and quiet, while
  the full app remains the cardless History/Settings surface.
- **Desktop OTA:** unlike mobile's Expo/EAS Update, desktop uses
  `electron-updater` against an HTTPS feed (`latest.yml` + packaged installer).
  No feed is live: `apps/desktop/package.json` still points at
  `https://updates.example.invalid/aura`, and no signed Windows installer or
  packaged release exists here. To ship PC updates: build/sign NSIS on Windows
  (or AppImage on Linux), host latest.yml/installer on HTTPS, set
  `build.publish`/`AURA_UPDATE_URL`; models remain in `<userData>/models` and
  survive updates. Documented in `docs/DESKTOP_REDESIGN.md` §3; not faked.
- **Verification:** `npm run verify` passes (16 files / 128 tests, lint,
  typecheck, build); `npm run smoke:desktop` passes **19/19** under Xvfb with the
  chat opening unfocused (`getFocusedWindow()` is not the chat) and Esc
  collapse. Multi-turn loading/streaming/complete/error/light layouts were
  inspected in the built Electron popup. Real Windows focus/drag/transparency
  and hosted desktop auto-update remain pending hardware/infrastructure.


## D27 — Slim desktop packages (0.1.1): 792 MB → 282 MB Windows / 351 MB Linux

- **Choice:** replace electron-builder's default workspace collection with
  `apps/desktop/scripts/package-desktop.mjs`, which stages an isolated app with
  only the built renderer/main/preload + `@qvac/sdk` runtime closure, registers
  only the `llamacpp-completion` plugin in a tiny Bare worker, prunes unused
  QVAC audio/image/OCR engines + `bare-ffmpeg`, prunes every non-target
  `prebuilds/<os>-<arch>` directory, strips source maps/type declarations/unused
  browser-mobile SDK bundles, limits Electron locales to `en-US`, and disables
  asar so native `bare-sidecar`/Bare binaries are real files.
- **Why:** the first public Windows installer was 755 MiB (792 MB) because
  electron-builder pulled all workspace production deps (Expo/React Native from
  mobile), all QVAC engines, and native prebuilds for every OS. Desktop only runs
  local VisionPsy2 via llama.cpp. Users asked to cut the download size.
- **Trade-off:** desktop GPU/audio/image-generation QVAC capabilities are not
  bundled (the app never exposed them); `asar` is disabled; the remaining size is
  mainly QVAC's fabric native library (~290 MB on Windows) and Electron. Going
  lower needs an on-demand runtime-pack download. Linux AppImage remains larger
  than Windows because of its separate CUDA package.
- **Verification:** pruned staged runtime loaded the real VisionPsy2-850M model
  in 29.4 s inside the packaged Linux app (0.1.0 staging + 0.1.1 release build);
  GitHub Actions `desktop-v0.1.1` built Windows **282.5 MB** and Linux **350.9 MB**
  (down ~64% from 792 MB / 1.02 GB) and published them to GitHub Releases.
  `npm run verify` passes 17 files / 130 tests; smoke 19/19. Windows packaged
  runtime not launched on a Windows host in this environment.


## D28 — Daylights Optics: one private optical instrument across Android + desktop

- **Choice:** after rejecting the monochrome dashboard/chat UI as generic, the
  user chose **Direction A: Daylights Optics**. Both apps now share paper
  `#F7F7F2`, ink `#0C0D0F`, signal orange `#FF4D00` (capture/scan only) and
  cobalt `#2447F5` (answers/understanding/local trust), with Night Optics
  swapping surfaces without changing signal roles. Bricolage Grotesque
  (display + answers, variable 200–800) and Instrument Sans (UI/body,
  400–700) are bundled locally under SIL OFL; mono is reserved for real
  measurements. The Daylight Sight mark (open ink lens ring, orange sun in the
  gap, cobalt inner arc) replaces generic scan glyphs in the rail, answers,
  popup, orb, app icon and tray.
- **Product design:** desktop home is a single dark instrument stage with an
  animated aperture viewfinder and orange shutter bar; capture intake is a
  framed evidence print + ruled form; results are observation sheets; History
  is a contact sheet; the floating orb is a Daylight lens; the 436px overlay is
  compact **Field notes** with the captured frame pinned as proof, real
  multi-turn thread and composer, and an iris while reading. Mobile home is a
  daylight viewfinder with a tactile orange shutter (not a Lens/Shazam circle
  clone), observation-sheet results with pinned evidence, 2-column
  contact-sheet History and open instrument Settings with an ink storage
  readout. Android native orb/result overlay Kotlin draws the same palette.
  Default desktop theme moves from dark to light (Daylight); existing stores
  keep their chosen theme.
- **Why:** distinct, marketing-ready identity with the product metaphor in the
  interface itself: captured frame = evidence, orb = lens, History = contact
  sheet, local processing = visible seal. Orange never means save/understand;
  cobalt never means record. One signature motion (aperture closes to scan,
  opens with the answer) and reduced-motion removal; no fake states or cloud
  claims.
- **Preserved:** all real quick-scan/chat/cancel/drag/focus/cache behavior,
  local QVAC VisionPsy2 inference, sync/pairing/handoff, safe actions,
  History pruning, mobile native orb bridge and OTA runtime guards, slim
  desktop packaging and package/bundle IDs (`aura`, `@aura/*`,
  `io.aura.visualassistant`). Design boards/kit: `design/daylights-optics/`;
  spec: `docs/DESIGN_SYSTEM.md`.
- **Trade-offs / limits:** no physical Android device or Windows host in this
  environment; updated Kotlin overlays compile only on the next Android build
  and are not runtime-verified. Mobile store images are design renders of the
  implemented UI until recaptured on a device. Public `desktop-v0.1.1` and the
  current preview OTA still carry the previous UI; publishing a new desktop
  release/OTA/APK requires explicit approval.
- **Verification (28 Dec 2026):** `npm run lint` clean; `npm run typecheck`
  clean across all workspaces; `npm run test` **17 files / 130 tests** pass;
  desktop production build (`vite` + Electron main/preload) succeeds; mobile
  `expo export --platform android` bundles 1,159 modules and all 8 bundled
  font files; `npm run smoke:desktop` passes **19/19** under Xvfb with Daylight
  default → Night Optics → Daylight popup theme sync and zero console/page
  errors; launch film rendered 1920×1080, 30 fps, 24.8 s, 744 frames, 10.8 MB,
  silent (no music source; documented in `launch-film/REVIEW.md`).
  Android native Gradle compile, physical-device behavior, Windows-native
  behavior, new APK/OTA and desktop re-release are **not** verified/published.


### D28 addendum — Android preview OTA approved and published; PC deferred

- On 28 Dec 2026 the user approved testing Android first (“OTA android let me
  test that one now we do PC later”). A JS-only **Daylights** EAS Update was
  published to the `preview` branch for runtimes `0.1.0`–`0.4.0`: `0.1.0`
  `01a2bc28-baa3-782b-a01a-d293be6b1e17`; `0.2.0`
  `01a2bc2f-4b03-7700-8673-c8f152b58ef3`; `0.3.0`
  `01a2bc35-84b6-7ad2-b36a-d86802ecbe8c`; `0.4.0`
  `01a2bc3b-0f13-7027-9512-05b80390c9f7`. All four update manifests returned
  HTTP 200, 9 font assets (8 bundled OFL fonts + Ionicons), branch `preview`.
  Record: `evaluation/outputs/mobile-ota-daylights.json`.
- `publish-ota.mjs` now passes `--environment preview|production` for current
  EAS CLI non-interactive mode, and optionally loads a server-only credential
  file `~/.config/aura/expo.env` (mode 0600, gitignored, never committed) when
  `EXPO_TOKEN` is unset. The token is not stored in the repository.
- **Still not published:** no new APK (native overlay palette + new app icon
  remain source-only; existing `0.4.0` shows Daylights JS UI over its current
  native orb/sheet) and no new desktop release (PC follows later after approval;
  public `desktop-v0.1.1` stays on the previous UI).

## D29 — LocalPilot Vision Home dark instrument UI for Android (preview OTA)

- **Choice:** the user uploaded a `LocalPilot Vision Home-project.zip` with four
  360×760 dark screens and asked for the app to be “more like this”, then
  approved shipping it by OTA (“Ok start making changes in app use OTA as we
  agreed 👍”). The Android companion UI was rebuilt to match: `#0A0B0D` canvas,
  `#141519` cards, `#24262C` hairlines, `#2B2E35` strong rules, `#F5F5F0` ink,
  `#A4A7AF` muted labels, `#9A9EA7` sub-labels, `#8C9BFF` blue icon accent,
  `#FF5A14` orange actions, `#FF7A40` active tab, `#22242A` question bubble,
  `#3A3D45` off toggle; Bricolage Grotesque 700 for screen titles/stat numbers
  and Instrument Sans for UI/answers. Tokens live in one entry point
  `apps/mobile/src/theme.ts`; status bar is light and `userInterfaceStyle` is
  `dark`.
- **Screens:** **Photo scanner** home with header + On-device pill, orange
  **Scan photo**, **Import from library**, Screen orb toggle + Desktop link
  card, **Recent scans** (real latest sessions or dashed `No scans yet`);
  **Chat** session with captured photo, right-aligned question bubble,
  `LocalPilot Vision · On-device` answer, Copy / Share / Edit and a rounded
  composer (plus adds photos, orange arrow sends/analyses); **History** grouped
  Today / Yesterday / Earlier with 72px thumbnails, one-line preview and orange
  `Incomplete · …` state; **Settings** cards for On-device AI (Set up when not
  ready), Screen orb, Sync sessions, Desktop link, storage
  `Sessions / Entries / Photos / Used`, Clear sessions and photos, Check for
  updates, and version footer; dark **Welcome** and **Screen orb sheet**.
  Bottom tabs are Assistant / History / Settings with the kept spring-animated
  active indicator (required by the motion test) and a handoff badge.
- **Preserved:** all real local QVAC VisionPsy2 inference, capture camera/library
  flows, edit/original result, save-to-History, follow-up images, Sync/Devices/
  pairing/handoff/auth sheets, Screen orb setup/fallback, OTA check/restart,
  storage clear confirm, safe actions, accessibility roles/labels and reduced
  motion. Desktop and the App UI Studio desktop screens stay Daylights paper.
- **Trade-offs / limits:** the `0.4.0` APK is not rebuilt, so its native
  `ResultOverlayView`/`OrbOverlayView` keep their previous colors until a future
  native build (Kotlin source was recoloured to the dark palette); the app icon
  is unchanged. The RN Web harness is a rendered component check, not a native
  device test; on-device OTA fetch/render remains for the user's phone test.
  Visible product name stays **LocalPilot Vision** in the app headers where the
  uploaded prototype shortened it to “LocalPilot”.
- **Verification (29 Dec 2026):** `npm run verify` passes (exit 0; lint,
  typecheck, **18 files / 138 tests**, desktop + studio builds); mobile tests
  assert the dark palette and screen copy; `npx expo export --platform android`
  bundles 1,159 modules / 19 MB HBC + 9 assets; temporary react-native-web + Vite
  + Chromium harness rendered 9 states with zero errors at 390×844 @2x
  (`docs/ui-audit/mobile-dark/`). Preview OTA published to runtimes `0.1.0`–
  `0.4.0` (`0.1.0` `01a2c338-5eda-73bd-a662-35c0cdd33b13` /
  `6cb494e4-3290-4a96-ad24-a07c7d338103`; `0.2.0`
  `01a2c33d-0380-7d07-b8db-3612df7bfacc` /
  `e67b8b16-3f30-4fc4-9aa2-4418cf638633`; `0.3.0`
  `01a2c342-3a75-7121-b031-dba28568d129` /
  `b08855fa-eb89-4965-b5fc-9c11a080c86b`; `0.4.0`
  `01a2c346-0e26-7f32-8100-31312c8d38c0` /
  `c8759e2c-5f58-416a-b316-d7923f7caf3f`). All four manifests HTTP 200 with
  matching IDs, branch `preview`, 9 font assets, app name `LocalPilot Vision`;
  record `evaluation/outputs/mobile-ota-dark-home.json`.

## D30 — Scan-flow fixes + faster on-device replies (Android OTA)

- **Problem:** after the dark UI OTA, users saw a new scan open an old chat, could
  not preview their own image, saw an unneeded Edit button, and local replies
  took minutes (model load + 512 image tokens + long prompts on 1-thread CPU).
- **Fixes:** new scans are capture-first: `useAuraMobile.startCapture` waits for
  camera/library, then creates a brand-new conversation and attaches the image;
  `SessionScreen` is keyed by `conversationId`; stale Screen-orb open-session
  events are consumed only on native foreground events and cannot override a
  capture (and are cleared when a new capture starts). Draft/pending/chat images
  open a full-screen **Photo preview** sheet via the shared `BottomSheet`.
  The answer action row is **Copy / Share** only (Edit UI and editing state
  removed). Image picker quality 0.9 → 0.7.
- **Speed (top priority):** Android requests QVAC GPU (`device: 'gpu'` —
  Vulkan/OpenCL libs are already in the APK; OpenCL kernels cached in app cache
  via `openclCacheDir`) with automatic CPU retry if GPU load fails; CPU uses
  explicit 4 threads/4 batch threads; image cap 512 → 96 tokens; output cap
  160 → 48 tokens; context 4096 → 2048; compact mobile system prompts + 25-word
  instruction; model preloads at app startup after onboarding so load time is
  hidden before the first scan. The 850M VisionPsy2 model stays because the
  cached 550 MB weights load far faster than downloading a 3–6 GB multimodal
  Gemma 4 model (3.46–5.41 GB + 0.56–0.99 GB projector in QVAC 0.27).
- **Why:** a fresh action must always create a fresh session; previews must be
  visible and expandable; speed is dominated by token budget, thread count and
  GPU availability. Users should not wait minutes for a short visual answer.
- **Verification (29 Dec 2026):** `npm run verify` exit 0 — 18 files / 139
  tests; RN Web harness all 9 screens/actions zero errors, draft and chat image
  preview sheets opened, no Edit action; `npx expo export --platform android`
  1,159 modules, 19 MB HBC, 9 font assets. CPU-only benchmark case A with app
  config/prompt: **23.6 s** total / **13.6 s** first token (old eval 247.3 s /
  92.3 s; load 18.4 s moved off the request path by preload; 169 vs 668 prompt
  tokens; 22 vs 98 generated tokens). OTA published to all four preview
  runtimes: `0.1.0` `01a2c3c0-5d93-7555-885b-a4ce002ec10d` / `fb04cbb5-c276-4873-bf62-6fa095e17059`; `0.2.0` `01a2c3c4-9090-7d24-a78e-6adc66c59b25` / `57c0e7b1-aeef-46c5-8c98-72c759869532`; `0.3.0` `01a2c3c9-3843-758e-a321-c31215f7468c` / `92cf2f82-3bb4-4ffe-9925-ccbb3892fd1f`; `0.4.0` `01a2c3cd-db7d-72ca-aac2-555ddeef2a8e` / `7352ab1e-8665-48ab-9621-896152657d27`; all manifests HTTP 200, branch `preview`, app
  `LocalPilot Vision`; record `evaluation/outputs/mobile-ota-speed-fix.json`.
- **Limits:** no Android device/GPU in this environment; actual phone GPU
  acceleration and latency are unverified until the user tests the OTA. No APK
  rebuilt; native orb/sheet overlay and icon unchanged on existing 0.4.0.

## D31 — Chat keyboard lift + camera/library source chooser (Android OTA)

- **Problem:** on Android 15/16 the app targets SDK 36 and React Native runs
  edge-to-edge; the window no longer resizes for the keyboard. `SessionScreen`
  only used `KeyboardAvoidingView` padding on iOS, so on Android the keyboard
  covered the composer and users could not see what they were typing. The Chat
  **+** button also went straight to the photo library with no camera/upload
  choice.
- **Fix:** `useAndroidKeyboardInset` listens to `keyboardDidShow`/
  `keyboardDidHide` on Android API 35+ and applies the IME height (minus the
  navigation-bar inset already padded by the dock) as root bottom padding;
  older Android versions keep native `adjustResize`. `SessionScreen` uses the
  hook and scrolls the thread to the end when the keyboard opens; `DevicesScreen`
  uses the same hook so its form fields stay visible too. The Chat **+** button
  now dismisses the keyboard and opens the shared `BottomSheet` titled **Add a
  photo** with **Take photo** (camera) and **Choose from library** (upload)
  rows, wired to `aura.takePhoto` and `aura.pickImages`.
- **Why:** Android edge-to-edge requires JS to consume IME insets; native
  `adjustResize` alone is insufficient. A single chooser in Chat matches the
  Assistant screen's explicit Camera/Library actions.
- **Verification (2026-12-30):** `npm run verify` exit 0 — 18 files / **140
  tests** (added keyboard-inset + source-chooser assertions); RN Web harness
  screenshot `docs/ui-audit/mobile-dark/chat-add-photo.png` with sheet opening
  and zero console/page errors; `npx expo export --platform android` 1,160
  modules, 19 MB HBC, 9 font assets. Preview OTA published to all four runtimes:
  `0.1.0` `01a2c45f-a097-7a15-9db9-47b47a88ed52` / `fb2ee67b-cd8a-4a2c-9a05-af5bd35db2b7`; `0.2.0` `01a2c463-e9d7-710e-9400-a4991f732c26` / `6ac7c0b1-8bf2-4ebb-83d6-607e505ca18d`; `0.3.0` `01a2c468-5452-79c0-82e9-aca5dc5afe1d` / `19abf478-bf0a-4a1b-94c2-51922b0d23a8`; `0.4.0` `01a2c46c-9246-7227-9b27-17c958ec5373` / `8dc38592-a646-42ee-aded-2d13db31be6f`; all manifests HTTP 200, branch `preview`, app `LocalPilot
  Vision`; record `evaluation/outputs/mobile-ota-keyboard-fix.json`.
- **Limits:** no physical Android device in this environment; real-phone
  keyboard lift and camera/library launches still need the user's phone test.
  No APK rebuilt; native orb/sheet overlay and icon unchanged.

## D32 — Desktop Home dark parity + fast replies (0.1.2)

- **Goal:** apply the same design rules and speed rules to the Electron desktop
  app as the phone app, end to end, and ship an actual desktop release.
- **Design:** desktop now uses the **LocalPilot Vision Home dark instrument**
  system on every surface (`apps/desktop/src/home.css` + dark-first tokens in
  `packages/ui-tokens/src/theme.css`): `#0A0B0D` canvas, `#141519` cards,
  `#24262C` hairlines, `#F5F5F0` ink, `#8C9BFF` blue icons/links and `#FF5A14`
  signal orange. Dark is the single theme; `main.tsx` sets it before paint,
  `useLocalStore` + the main-process store migrate old `light` stores, and
  Settings explains the single appearance (theme toggle removed). Surfaces:
  rail, topbar, Home instrument + dark cards, capture intake, Chat, History
  cards, Activity, Settings, capture picker, dialogs, orb and screen chat.
- **Interaction parity:** desktop answer actions are **Copy / Save note** only;
  Edit state/UI and `saveEdit` callback removed (legacy edited messages still
  expose the preserved original). Intake previews, pending follow-up images
  and chat attachments open a full-size **Photo preview** dialog
  (`ImagePreviewDialog`).
- **Speed:** `apps/desktop/electron/shared/vision-config.ts` defines compact
  desktop config: `ctxSize 2048`, `imageMaxTokens 96`, `predict 48`, threads 4,
  timeout 300 s, compact prompts + 25-word answer instruction, history
  2 messages / 1200 chars and empty when a new image is attached. VisionEngine
  wires the budget/threads and `VisionService` prompt builder. GPU is requested
  by default with automatic CPU retry (`AURA_MODEL_DEVICE=cpu` opts out).
  Desktop preloads the model after startup when app + cache are ready
  (production/development only; smoke/test remain lazy).
- **Why:** mobile and desktop should feel like one product; the old desktop
  full prompt/1024 image tokens/640 predict tokens/10-message history made
  replies impractically slow. Reusing the compact 850M path keeps the cached
  550 MB model and avoids a multi-GB model download.
- **Verification (30 Dec 2026):** `npm run verify` exit 0 — **19 files / 144
  tests** (new `tests/desktop-speed.test.ts`; updated desktop UI/app/theme/
  packaging tests); Electron Xvfb smoke **22/22** with zero console errors and
  refreshed dark screenshots; benchmark old desktop config timed out at 600 s
  vs **34.99 s** new (first token 14.90 s, 172 prompt tokens, 34 generated,
  CPU-only host with GPU fallback) — **≥17.1×**; mobile benchmark remains
  10.48× / 6.79×. GitHub Actions run `52689528785` success; release
  `desktop-v0.1.2` published from commit `2997b4f` with Windows installer
  282.7 MB and Linux AppImage 351.1 MB (records
  `evaluation/outputs/desktop-speed-benchmark.json`,
  `evaluation/outputs/desktop-release-0.1.2.json`).
- **Limits:** Windows installer was not launched on Windows here; no GPU or
  physical device in this environment, so real GPU acceleration/latency still
  needs the user's test. Desktop auto-update feed remains manual GitHub
  Releases; App UI Studio's 7 desktop mock screens still depict the previous
  Daylights paper design until recaptured.

## D33 — Desktop follows the supplied design project (0.1.3)

- **Input:** user uploaded `LocalPilot Vision-project.zip` with desktop artboards
  (Home, Intake, Result, PCHistory, Activity, PCSettings, Orb, Dialogs) and said
  “look at thos desktop desktop add yours and remove what not nice”.
- **Applied:** rebuilt the real Electron UI around those artboards via
  `apps/desktop/src/design-v2.css` and new/restructured components: cleaner rail
  (brand, Quick scan, Home/History/Activity/Settings, local privacy card), minimal
  topbar (title + shortcut/model pills), simplified Home scanner card + capture
  and status cards, large preview intake with Full size/Retake + Ask about it +
  suggestion chips, centered 760px Chat with Copy / Save note + always-ready
  pill composer, full-page searchable History with Today/Yesterday cards,
  two-column Activity (Events + Model runs), four-card Settings page (Local AI,
  Sync, Privacy, Diagnostics), and restyled dialogs + Screen chat popup.
- **Removed:** duplicate topbar breadcrumb/Link phone/Quick scan, old rail
  phone/inbox/save footer, Daylights instrument/iris home, split History
  contact-sheet workspace, on-demand follow-up trigger, Edit answer UI, separate
  tabbed Settings modal as the main screen, and Light/Dark toggle.
- **Preserved:** real local inference, fast desktop budget (96 image tokens / 48
  reply tokens / 2048 context / 4 threads / GPU-first with CPU fallback,
  compact prompt, 2-message history, eager preload), capture cache, History
  storage, sync/pairing/handoff, safe actions, updates and orb/popup focus rules.
  Advanced sync/account/device controls remain behind a subtle Settings footer
  link; clear-all-scans is a dedicated confirm that removes local scans/photos
  without signing out.
- **Verification (30 Dec 2026):** `npm run verify` exit 0 — 19 files / 144 tests;
  Electron Xvfb smoke 21/21, zero errors, screenshots refreshed; GitHub Actions
  run `52719640648` success; release `desktop-v0.1.3` from commit `10f8800`
  (Windows 282.7 MB, Linux 351.1 MB; record
  `evaluation/outputs/desktop-release-0.1.3.json`).
- **Limits:** Windows installer not launched on Windows here; no GPU/device
  hardware for real latency test. App UI Studio desktop mock screens still show
  the previous Daylights paper design until recaptured.

## D34 — Desktop becomes a main-process tray helper (0.2.0)

- **Problem:** the 0.1.3 desktop app applied the supplied design project, but in
  daily use the user found it still looked and felt like a mobile dashboard on a
  PC, the capture-to-answer flow was backwards and cluttered, and the model
  seemed to reload on every scan compared with the phone. The old quick popup
  also showed a squished side-by-side loading card over a translucent window.
- **Decision:** make the desktop app an invisible helper owned by the Electron
  main process. The only main window is **Setup & settings**; everyday use is
  tray + `Ctrl+Shift+Space` → tiny capture bar (Screen / Window / Area / Image)
  → waiting answer panel → streamed answer, with Recent scans in the tray.
  Optional floating orb is off by default. The approved architecture is option
  1: main process owns helper windows, capture/snip cropping, sessions, storage
  and inference.
- **Implemented:** `HelperAssistant` (`electron/main/helper-assistant.ts`) owns
  the capture bar, window picker, snip overlay and answer panel windows and
  handles whole-screen/window/area/image capture, DPR-aware `cropCaptureImage`,
  waiting-panel state, first question, follow-ups, retry/stop, persistence,
  Copy/Save note and recent scans. `SetupApp.tsx` renders setup/settings only
  and calls `setup.finish` (marks onboarded, hides to tray). New surfaces
  (`CaptureBar`, `WindowPicker`, `SnipOverlay`, `AnswerPanel`) use compact
  opaque PC chrome in `helper.css` with the existing dark palette. Tray menu
  shows real model status, capture, recent scans submenu, optional orb, Setup
  and Quit. `VisionEngine` now reports the resolved backend through
  `QvacVisionProvider.onBackendResolved` (load result + actual inference
  `stats.backendDevice`); `config.ts` caches it in `userData/backend.json` and
  `resolveDevice()` prefers env override, then cached backend, then GPU.
  Startup preloads the model once in main when the cache is ready and app env
  is not `smoke`; helper state broadcasts on `helper:state`.
- **Why:** the model worker no longer depends on any renderer window, so scans
  do not pay load time or teardown; a cached CPU fallback avoids repeating a
  failed GPU attempt on every launch; the waiting panel guarantees no
  inference or store writes happen until the user asks; tray recents replace a
  full dashboard page.
- **Verification (30 Dec 2026):** `npm run lint` pass; `npm run typecheck`
  pass (desktop `0.2.0`); `npm run test` **20 files / 150 tests** pass (new
  `tests/desktop-helper.test.tsx`; updated AI backend reconciliation, speed and
  packaging tests); `npm run build` pass; `npm run smoke:desktop` **13/13**
  pass under Xvfb with zero console/page errors and screenshots
  `evaluation/outputs/helper-*.png`. A separate real-model run loaded
  VisionPsy2-850M once in the main process, answered through the panel,
  persisted the session and reported/cached the backend. Source commit
  `8311236`, tag `desktop-v0.2.0`; GitHub Actions run `52739250182` success,
  release `desktop-v0.2.0` assets Windows 282,712,140 bytes / Linux 351,133,658
  bytes, all assets HTTP 200; record `evaluation/outputs/desktop-release-0.2.0.json`.
- **Limits:** Windows-native tray/global-hotkey/snip scaling/GPU behavior still
  needs the user's Windows test; the snip overlay targets the primary display
  in this pass; desktop updates remain manual GitHub Releases.
