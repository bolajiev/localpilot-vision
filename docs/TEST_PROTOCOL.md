# Test Protocol and Verification Record

Verified on **2026-12-19** in a headless Linux x86_64 VPS environment (6 vCPU AMD
EPYC, ~11.7 GiB RAM, Node `v22.23.5`, npm workspaces). This file records what
was actually executed, what it proved, and what remains unverified. It does not
claim tests or device checks that did not run.

## 1. Summary of executed verification

| Command | Result | Notes |
| --- | --- | --- |
| `npm run lint` | **pass** (0 errors, 0 warnings) | ESLint 9 + typescript-eslint across repo |
| `npm run typecheck` | **pass** | All packages + desktop + mobile `tsc --noEmit` |
| `npm run test` | **pass — 20 files, 150/150 tests** | Vitest 4, jsdom for desktop UI tests; includes mobile invariants/OTA/UX/Screen Orb/motion, desktop helper surfaces + legacy quick orb/popup suite, open-assistant flows, screen-diff and app-ui-studio data |
| `npm run build` | **pass** | Vite renderer + esbuild main/preload + mobile typecheck |
| `npm run verify` | **pass (exit 0)** | lint → typecheck → test → build |
| Daylights Optics source pass | **pass** | `npm run lint`; `npm run typecheck`; 18 test files / 136 tests; desktop Vite+esbuild build; `expo export --platform android` (9 assets incl. 8 bundled font TTFs); Electron Xvfb smoke 19/19; launch film rendered 24.8 s / 744 frames / 10.8 MB (silent) |
| App UI Studio (`apps/studio`) | **pass** | Android screens rebuilt to match the uploaded `LocalPilot Vision Home` dark 360×760 project (Home/Photo scanner, Chat, History, Settings + Welcome/Screen orb); 7 desktop screens unchanged. `npm run build -w @aura/studio` (Vite, fonts + images bundled); Playwright at 1500×1000: all 13 screens render with zero console errors/failed requests, inline copy edits persist to localStorage (`lp-app-ui-studio-v2`), component hide/restore works, Preview hides controls, PNG export (1080×2280 Android Home & Chat / 1920×1290 Desktop Assistant), JSON export → import round-trip, Copy brief; `tests/app-ui-studio.test.ts` (6). Hosted editor redeployed to the same Vercel project and re-checked. |
| LocalPilot Vision Home dark UI OTA (EAS Update) | **pass — Published! (all four runtimes, JS-only)** | Source commit `e429f46` (docs record in the follow-up commit): `0.1.0` `01a2c338-5eda-73bd-a662-35c0cdd33b13` / `6cb494e4-3290-4a96-ad24-a07c7d338103`; `0.2.0` `01a2c33d-0380-7d07-b8db-3612df7bfacc` / `e67b8b16-3f30-4fc4-9aa2-4418cf638633`; `0.3.0` `01a2c342-3a75-7121-b031-dba28568d129` / `b08855fa-eb89-4965-b5fc-9c11a080c86b`; `0.4.0` `01a2c346-0e26-7f32-8100-31312c8d38c0` / `c8759e2c-5f58-416a-b316-d7923f7caf3f`; branch `preview`, Android, same bundle + 9 font assets; all four manifests HTTP 200 with matching IDs and preview endpoint matched; record `evaluation/outputs/mobile-ota-dark-home.json`. On-device fetch pending phone test. |
| Desktop 0.2.0 — tray helper: Setup-only, capture bar, snip, waiting panel (GitHub release) | **pass — lint/typecheck/build, 20 files / 150 tests, smoke 13/13, release published** | Commit `8311236`; replaced dashboard with Setup & settings + main-process helper (`helper-assistant.ts`, `SetupApp`, `CaptureBar`, `WindowPicker`, `SnipOverlay`, `AnswerPanel`, `helper.css`); capture bar → waiting panel creates nothing until asked; frozen-screen DPR-cropped snip; recent scans in tray; optional orb off; persistent main-process model worker preloaded once, resolved backend cached in `userData/backend.json`; real-model run answered/persisted/cached backend; GitHub Actions run `52739250182` success (Windows 3m39s, Linux 1m51s, publish 49s), release `desktop-v0.2.0` assets Windows 282,712,140 bytes / Linux 351,133,658 bytes, all assets HTTP 200; screenshots `evaluation/outputs/helper-*.png`; record `evaluation/outputs/desktop-release-0.2.0.json`. Windows installer not launched on Windows here; real Windows tray/hotkey/snip/GPU pending user test. |
| Desktop 0.1.3 — supplied desktop design project (GitHub release) | **pass — verify, smoke 21/21, release published** | Commit `10f8800`; applied user-uploaded desktop artboards (Home, Intake, Result, History, Activity, four-card Settings, Orb/Screen chat, dialogs) via `design-v2.css` and restructured components; removed old topbar/rail clutter, split History, Edit UI and theme switch; `npm run verify` 19 files / 144 tests; Electron Xvfb smoke 21/21; screenshots refreshed (`desktop-{control,intake,preview,history,history-empty,result,activity,settings,night,popup,orb}.png`); GitHub Actions run `52719640648` success, release `desktop-v0.1.3` assets Windows 282.7 MB / Linux 351.1 MB; record `evaluation/outputs/desktop-release-0.1.3.json`. Windows installer not launched on Windows here; real GPU/latency pending user device test. |
| Desktop 0.1.2 — Home dark design + fast replies (previous GitHub release) | **pass — verify, smoke 22/22, release published** | Commit `2997b4f`; `npm run verify` 19 files / 144 tests; Electron Xvfb smoke 22/22 (Home dark, intake + full photo preview, History, result no Edit, Activity, Settings, single dark theme + popup sync, orb/popup/tray, zero console errors); screenshots `evaluation/outputs/desktop-{control,intake,preview,history,history-empty,result,activity,settings,night,popup,orb}.png`; benchmark old desktop config >600 s timeout vs 34.99 s new (≥17.1×, CPU-only host; GPU requested with CPU fallback), record `evaluation/outputs/desktop-speed-benchmark.json`; GitHub Actions run `52689528785` success (Windows 4m01s, Linux 1m36s, publish 30s), release `desktop-v0.1.2` assets Windows 282.7 MB / Linux 351.1 MB; record `evaluation/outputs/desktop-release-0.1.2.json`. Windows installer not launched on Windows here; real GPU/latency pending user device test. |
| Chat keyboard + photo-source OTA (EAS Update) | **pass — Published! (all four runtimes, JS-only)** | Source commit `20c9ccd`: `0.1.0` `01a2c45f-a097-7a15-9db9-47b47a88ed52` / `fb2ee67b-cd8a-4a2c-9a05-af5bd35db2b7`; `0.2.0` `01a2c463-e9d7-710e-9400-a4991f732c26` / `6ac7c0b1-8bf2-4ebb-83d6-607e505ca18d`; `0.3.0` `01a2c468-5452-79c0-82e9-aca5dc5afe1d` / `19abf478-bf0a-4a1b-94c2-51922b0d23a8`; `0.4.0` `01a2c46c-9246-7227-9b27-17c958ec5373` / `8dc38592-a646-42ee-aded-2d13db31be6f`; branch `preview`, Android, bundle `_expo/static/js/android/index-689efc8d7a5166a62a331cba6d800c0e.hbc`, 9 font assets; all four manifests + preview endpoint HTTP 200 with matching IDs; record `evaluation/outputs/mobile-ota-keyboard-fix.json`. Real-phone keyboard lift and camera/library launch pending phone test. |
| Mobile scan-flow + speed-fix OTA (EAS Update) | **pass — Published! (all four runtimes, JS-only)** | Source commit `40e41ec`: `0.1.0` `01a2c3c0-5d93-7555-885b-a4ce002ec10d` / `fb04cbb5-c276-4873-bf62-6fa095e17059`; `0.2.0` `01a2c3c4-9090-7d24-a78e-6adc66c59b25` / `57c0e7b1-aeef-46c5-8c98-72c759869532`; `0.3.0` `01a2c3c9-3843-758e-a321-c31215f7468c` / `92cf2f82-3bb4-4ffe-9925-ccbb3892fd1f`; `0.4.0` `01a2c3cd-db7d-72ca-aac2-555ddeef2a8e` / `7352ab1e-8665-48ab-9621-896152657d27`; branch `preview`, Android, bundle `_expo/static/js/android/index-22f60b15de708246f14e87f298c343df.hbc`, 9 font assets; all four manifests + preview endpoint HTTP 200 with matching IDs; record `evaluation/outputs/mobile-ota-speed-fix.json`. On-device GPU/latency pending phone test. |
| Daylights Optics Android preview OTA (EAS Update) | **pass — Published! (all four runtimes, JS-only)** | Commit `344a289` + publish-script env flag: `0.1.0` `01a2bc28-baa3-782b-a01a-d293be6b1e17` / `9dc54020-ef31-4364-b818-2afa6b0a2f3c`; `0.2.0` `01a2bc2f-4b03-7700-8673-c8f152b58ef3` / `f451a4a2-39a6-4347-a892-ef38a493f7d4`; `0.3.0` `01a2bc35-84b6-7ad2-b36a-d86802ecbe8c` / `68c6f3c1-546e-4fbe-b871-c435a26b5082`; `0.4.0` `01a2bc3b-0f13-7027-9512-05b80390c9f7` / `8de7911f-e4ec-4e38-94a5-72a36284b3b8`; branch `preview`, Android, 8 font assets + Ionicons; record `evaluation/outputs/mobile-ota-daylights.json`. On-device fetch still pending phone test. |
| `npm run smoke:desktop` | **pass — 13/13 checks** | Electron 39.8.10 built app under Xvfb; desktop 0.2.0 helper: Setup-only first run, preload isolation, model/update/config state, invalid IPC rejection, safe note, orb off + tray/hotkey, capture bar → waiting panel (nothing runs), window picker, area snip crop, Finish setup hides window, helper works with Setup hidden and recent scans reopen, zero console/page errors; report + `helper-*.png` screenshots |
| `npm run evaluate` | **pass (exit 0)** | Real QVAC VisionPsy2-850M CPU inference, 3 cases, 12 m 12 s |
| `npm run evaluate -- --dry-run` | **pass** | Prints resolved model paths/settings/prompts, no inference |
| `cd apps/mobile && npx expo export --platform android` | **pass (exit 0)** | Latest dark-UI export: 1,159 modules, 19 MB Hermes bundle + 390 KB `Ionicons.ttf` + 8 bundled Bricolage/Instrument fonts; earlier exports also passed |
| `./gradlew :aura-screen-orb:compileDebugKotlin` / `:app:processDebugMainManifest` (local) | **pass — BUILD SUCCESSFUL** | Latest 0.4.0 Kotlin compile includes `ResultOverlayView` (one deprecation warning for `announceForAccessibility`); merged debug manifest contains `SYSTEM_ALERT_WINDOW`, `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_MEDIA_PROJECTION`, `POST_NOTIFICATIONS`, `AuraScreenOrbService` (`foregroundServiceType="mediaProjection"`), `ScreenOrbActionReceiver` |
| `eas init` / `eas build -p android --profile preview` (EAS cloud) | **pass — build FINISHED** | Latest 0.4.0 Screen orb on-screen result sheet release: build `dd11df86-81b2-40df-aebd-b1aac77121b3` (finished 2026-12-20T17:30:13Z), 208 MB APK at `artifacts/aura-preview-0.4.0.apk`, SHA-256 `1a9870bb…927a`, targetSdk 36; APK manifest verified via `aapt2`. Earlier 0.3.0 `6feebb7d-159a-4497-a510-65c8468cffde`, 0.2.0 and 0.1.0 builds also FINISHED. |
| `node scripts/publish-ota.mjs --branch preview --platform android ...` (EAS Update) | **pass — Published! (both runtimes)** | Commit `5d639cf`: runtime `0.1.0` update `01a292d9-426e-7ecb-aa3b-add99a6d9788` (group `ba830890-4eef-46cc-8b50-ba3d0b28a910`); runtime `0.2.0` update `01a292db-5b49-7843-9eed-7638d026c6fe` (group `4372acdc-d2fd-494b-9929-3ca812a9cef4`); both branch `preview`, Android bundle hash `HF2imtkcrtQK7sM6xpOiEo-LTPph_gr06…`. Earlier 0.2.0-only update `01a2929c-d2a0-7b5b-8711-e4e50ef38090` and 0.1.0 update `01a2901c-caaa-7e3d-9c91-01e3b1070fc2` also published. |
| `node scripts/publish-ota.mjs --branch preview ... "Simple chat and faster on-device answers"` | **pass — Published! (both runtimes)** | Commit `caa3723`: runtime `0.1.0` update `01a29328-86aa-7584-bc59-3aa2b1ccd933` (group `7a2069e3-2b08-4f93-8467-6d7594ec889c`); runtime `0.2.0` update `01a2932a-909c-71b8-a212-8d7041488ea5` (group `38461f7d-090d-4beb-a1e5-e10783ec2a3e`); branch `preview`, Android. |
| `node scripts/publish-ota.mjs --branch preview ... "LocalPilot Vision companion branding and bottom navigation"` | **pass — Published! (both runtimes)** | Commit `89e2a10`: runtime `0.1.0` update `01a29387-225c-7bcd-97d3-08f7e653c9a6` (group `8de085a7-0159-4985-afd2-942b3782a59f`); runtime `0.2.0` update `01a29389-4129-7a5e-867d-dec5fd58de78` (group `b1b459de-115a-45e3-9b3e-27934d96e205`). |
| `node scripts/publish-ota.mjs --branch preview ... "Capture-first mobile companion redesign"` | **pass — Published! (both runtimes)** | Commit `3af7084`: runtime `0.1.0` update `01a293b5-cc68-73d7-b2cd-cd04c0b2df22` (group `fd71b3b4-f695-4beb-8842-bae278e9f1a8`); runtime `0.2.0` update `01a293b7-e1e1-771c-a417-ac5cc0bbfb76` (group `eb7aa80a-42dd-475b-bcd0-ed18447f8ddf`). |
| `node scripts/publish-ota.mjs --branch preview ... "Android Screen orb with floating screen capture"` | **pass — Published! (all three runtimes)** | Commit `e150b0a`: runtime `0.1.0` update `01a2941a-619b-703d-b594-2adea562e6f0` (group `83093132-e972-4daa-bfa8-b012099c51dd`); runtime `0.2.0` update `01a2941c-6798-713d-8985-ed45abd64bdb` (group `6f6fa530-7695-497b-8bac-bb688d3dca17`); runtime `0.3.0` update `01a2941e-93b1-7e3a-8c37-95c657ce01d6` (group `bed6941f-a2ba-4e92-ac5b-7f6e2c38cc02`). |
| `node scripts/publish-ota.mjs --branch preview ... "Screen orb on-screen answer sheet and cardless mobile UI"` | **pass — Published! (all four runtimes)** | Commit `d1333b4`: runtime `0.1.0` update `01a29486-164a-7e8b-a4fc-e9b8d6271eb8` (group `b03f2487-1fdd-493c-8a76-334c9ad20cc1`); runtime `0.2.0` update `01a29488-4cde-7d7a-986b-74e6ee39a701` (group `53b47ca9-244a-4dcd-bba5-ac0b6c950d94`); runtime `0.3.0` update `01a2948a-731e-744b-a644-41afbd24b03c` (group `7f2c31b9-eb94-4a96-8d14-3c45140d87ac`); runtime `0.4.0` update `01a2948c-e54a-7156-8c76-0b26f0085a10` (group `608bfb5b-5d09-4a97-9b64-494bab21e221`). |
| `node scripts/publish-ota.mjs --branch preview ... "Smooth mobile transitions and History data cleanup"` | **pass — Published! (all four runtimes, JS-only)** | Commit `0a83061`: runtime `0.1.0` update `01a298a2-2d66-7d60-a328-abd865051dc8` (group `e8eec54c-6918-483a-9a53-833ea112b8be`); runtime `0.2.0` update `01a298a4-9dec-75c8-ac96-191fd559c871` (group `9072ec7e-3715-41cd-ab38-d73461120d8c`); runtime `0.3.0` update `01a298a7-0b20-7fe5-b03a-b71cc2117929` (group `07ecfc97-81e0-4e06-a3f7-b33412ce9e55`); runtime `0.4.0` update `01a298a9-744f-7b20-808d-46fda82bc92d` (group `d3f5abbc-413e-4933-b682-991a552ec936`). |
| Expo Updates manifest lookup (`GET https://u.expo.dev/0a872acd-9d05-4718-96ed-36bc68568912`, channel `preview`, runtime `0.1.0`, `0.2.0`, `0.3.0` and `0.4.0`) | **pass — HTTP 200 for all four** | Latest (Daylights, 28 Dec 2026): headers `expo-update-id` matched `01a2bc28-…` / `01a2bc2f-…` / `01a2bc35-…` / `01a2bc3b-…`; multipart manifests reported the right `runtimeVersion`, `branchName: preview`, 9 `font/ttf` assets, groups `9dc54020-…` / `f451a4a2-…` / `68c6f3c1-…` / `8de7911f-…`, app name `LocalPilot Vision`. Previous update `0a83061` (`01a298a2-…` / `01a298a4-…` / `01a298a7-…` / `01a298a9-…`) verified the same way. On-device fetch still pending hardware. |
| `cd apps/mobile && npx expo config --type public --json` | **pass** | Config resolves including `@qvac/sdk/expo-plugin`; linked project ID enables `expo-updates`, `updates` (`ON_LOAD`), `runtimeVersion: { policy: 'appVersion' }`; `AURA_RUNTIME_VERSION=0.1.0` overrides it to `"0.1.0"` for compatible-runtime publishing. |

### Not executed (no hardware/credentials)

- Physical Android install/launch and on-device QVAC inference (the EAS cloud APK built successfully, but no device was attached).
- Direct local `expo run:android` on a physical device (local `expo prebuild --platform android --no-install` was validated; EAS ran the full prebuild + Gradle build).
- Windows NSIS installer build and Windows launch/GPU behavior.
- Live Supabase project: actual RLS enforcement, pairing QR scan, two-device
  sync/handoff, revocation, Edge Function account deletion.
- 490M fallback benchmark.
- Live packaged `electron-updater` download/install from a hosted feed and real on-device QVAC model-cache persistence.
- Receiving/applying published EAS Updates on a physical device (no device attached); the latest 0.4.0 JS-only motion/History-cleanup update (commit `0a83061`) was published to `0.1.0`/`0.2.0`/`0.3.0`/`0.4.0` and served HTTP 200 for all four (§1). On-device Screen orb permissions, overlay rendering/tap/drag, native result sheet popup/drag/Copy/Open, background inference while the app is paused, frame capture and auto-analysis are likewise unverified on hardware.

A protocol for these is in §7.

## 2. Automated tests (`npm test`)

130 tests across 17 files, all passing. Tests never call a real model (except the
evaluation runner) or a real Supabase project; network and native boundaries are
faked at module/service boundaries, and the real boundaries are verified
separately by the evaluation runner, SQL static checks, Gradle compilation, and
Electron smoke.

| File | Tests | Coverage |
| --- | --- | --- |
| `tests/schemas.test.ts` | 7 | Preset enum, conversation/message validation, UUID/timestamp checks, image MIME/size limit (positive file size), remote attachment strips `localUri`, pairing URL round-trip + expiry parsing, handoff defaults and shared error shape. |
| `tests/core.test.ts` | 20 | The three ordered presets and versioned prompts (including honesty/uncertainty/screenshot-untrusted rules), prompt composition, structured extraction parsing/fallback warning, conversation creation/title, human edit preserving `originalContent`, bounded history, attachment candidate validation and explicit-share consent, safe-action policy (confirmation required, single-line command copy policy), suggested-command extraction ordering/fences/prompt lines/dedupe/`#` comments/limits, error shape normalization, renderer `getErrorInfo` decoding both contextBridge envelope and `.aura` shapes. |
| `tests/ai.test.ts` | 11 | Model catalog pinning 850M primary / 490M fallback, image URI normalization, `QvacVisionProvider` with injected fake SDK: load config/model/projection paths, media+text history composition, streaming `contentDelta`/`onToken`, stats/duration/runtime/device metadata, analyze-before-init error, empty output and SDK failure mapping to `AuraError` (user message distinct from internal), abort cancellation calling `sdk.cancel` and keeping provider ready, single unload on dispose. `VisionService`: lazy init, prompt composition, status events, empty/pre-aborted rejection, load failure normalization, cancel keeps engine ready, error normalization. |
| `tests/sync.test.ts` | 17 | Sync envelope excludes `localUri`/bytes and filters by conversation; `mergeMessages` one-sided append ordering, newer human edit wins, equal timestamp server-copy deterministic resolution with conflict record, `mergeConversation` newer metadata/title/preset; `SyncOutbox` dedupe, ordered retry from failed op, attempt count, state events, empty flush; unconfigured client error; `shareAttachment` refuses without consent before any storage/db call, uploads only confirmed image under authenticated user path with MIME/upsert and metadata, rejects unsupported/zero-size image; pairing RPC URL carries no user id and only token payload, expiry/invalid mapping, local reject of expired payload before server call; revoked device cannot re-register; attachment signed URL lookup uses signed-in user's row. |
| `tests/supabase-static.test.ts` | 11 | Reads the migration/seed/.env/client sources: RLS enabled on all 9 tables; every table has an `auth.uid()` policy; private `aura-attachments` bucket MIME/size + owner folder policies with no `anon` grants; pairing/edit/delete RPC execute revoked from `public` granted to `authenticated`; pairing single-use/expiry/source≠target checks, token hash only, rate limit; attachment/message constraints and edit timestamp guard/original preserved; message/handoff/conversation inserts gated on non-revoked devices; `.env.example` placeholders only, `.env` and `.models/` ignored; no service-role variable in client code; no cloud vision API endpoints in AI/app code; seed creates no accounts/secrets. |
| `tests/desktop-ui.test.tsx` | 11 | jsdom + Testing Library: custom modal focus trap/initial confirm focus/Escape/restore focus and inline error recovery; `MessageItem` edited metadata, original-output toggle, edit submission, copy/save-note/copy-command confirmations, suggested command labels, local image preview + explicit share request (no "Shared" badge), synced-not-downloaded state + download; `HandoffDialog` active targets only, text-only default without upload warning, explicit image tick shows upload consent and only includes selected id, unconfigured sync state; `SafeActionDialog` exact payload/never-executes notice + confirm; `AuthForm` validation without calling sign-in then valid submit. |
| `tests/model-manager.test.ts` | 5 | Desktop model cache: downloads missing GGUFs once into `<userData>/models`, verifies byte size + SHA-256, writes mode 0600, emits progress, reuses cache on a new manager instance (simulated updated launch) without network, reuses dev `.models` without network, env override precedence, corrupt download discarded with friendly `MODEL_LOAD_FAILED`, cancel cleans up and keeps state clean. |
| `tests/mobile-design-system.test.ts` | 9 | Static mobile design-system invariants: single token entry point, zero hardcoded hex colors, zero raw fontSize/radius literals, no legacy shadows/Touchable*/gradients/raw `<Text>` outside primitives, single shared BottomSheet modal, Ionicons icon family, safe-area provider + accessible tab bar, optional native safe-area adapter for OTA compatibility, AppButton/IconButton/BottomSheet/Toast contracts. |
| `tests/mobile-ota.test.ts` | 3 | OTA config/publisher invariants: linked EAS project enables `ON_LOAD` updates with `appVersion` policy, `AURA_RUNTIME_VERSION` overrides runtime for older binaries, `app.json` lists all compatible runtimes and the publisher script targets all of them. |
| `tests/mobile-screen-orb.test.ts` | 9 | Android Screen orb/on-screen result invariants: manifest declares overlay + foreground media-projection service; service starts foreground before `getMediaProjection`, registers callback before `createVirtualDisplay`, hides orb before capture, shows the in-place result sheet without launching the Activity; `ResultOverlayView` has real loading/error/complete states, drag-down dismissal, Copy/Open actions, native clipboard and accessibility; module has overlay update/open-session bridge and explicit overlay/notification/capture consent; JS loads native module optionally, streams loading/streaming/complete/error to the sheet, falls back to opening the app on 0.3.0; no Recent results, preset tags or boxed `<Group>` in Assistant/Session/History; 0.4.0/versionCode 4 + four runtimes. |
| `tests/mobile-motion.test.ts` | 4 | Motion/flow regression checks: major press scale feedback, animated active tab indicator, screen transition + reveal tests, capture stays on Assistant until an image arrives (no blank session flash), canceled/empty session cleanup in hook/storage, reduced-motion handling. |
| `tests/mobile-ux.test.ts` | 4 | Everyday-user mobile chat/speed budget: concise inference config (`contextSize ≤ 4096`, `imageMaxTokens ≤ 512`, `predict ≤ 160`, <60-word prompt instruction), tiny follow-up history and none for a new photo, photo-only send defaults with plain labels, and no technical model/mode jargon in primary chat screens. |
| `tests/desktop-app.test.tsx` | 4 | Full jsdom `App` flows with mock `window.aura`: open Assistant attach image → intake → simulated failure/retry → complete answer with model/duration metadata → human edit preserving original → store retains edit/original/successful run; observe screen states (`New screen content captured` → `Unchanged · cached context reused`) and `persistCapture`; quick-scan event → claim/persist copy → streaming overlay → complete → `Screen scan` saved to History → follow-up with captured image + bounded history → `Open in app` navigates History; cancelled quick scan rolls back conversation/attachment and deletes the local copy. |
| `tests/screen-diff.test.ts` | 3 | Pure screen-change signature tests: 16×16 BGRA luminance signature length, identical-frame zero difference, large visual change flagged, small pixel noise ignored, malformed/mismatched signatures and bitmap validation. |
| `tests/desktop-control-centre.test.tsx` | 3 | Open Assistant home (hero quick-scan circle, real orb/phone/model rows, no preset buttons), observing state + capture intake/cache reuse, and active session states: model loading/progress + Stop, streaming text, error retry, completed open answer with on-demand follow-up. |
| `tests/desktop-quick.test.tsx` | 7 | Floating orb tap vs drag state handlers; screen chat real loading/progress/streaming/Stop/Escape; multi-turn thread, captured thumbnail, Copy, drafting while busy, follow-up and Open in app; real error retry/open/close; header drag + rescan; pure `applyQuickOverlayUpdate` turn reducer (scan/follow-up/error/retry); `pruneEmptyConversations` drops interrupted empty sessions while keeping used ones. |
| `tests/desktop-packaging.test.ts` | 2 | Slim desktop packaging invariants: the Bare worker registers only the llama.cpp completion plugin; the staging script copies only the `@qvac/sdk` runtime closure, prunes unused engines/foreign prebuilds/maps, disables asar for spawnable sidecar binaries, uses `electronLanguages`, and the release workflow calls the slim Windows/Linux package scripts. |

`@testing-library/react-native` is not installed; mobile logic is covered through
shared packages, mobile TypeScript checking/export, static native invariants and
rendered RN Web harness checks rather than mounted RN component tests (see §6).

## 3. Desktop smoke (`npm run smoke:desktop`)

Prerequisite: `npm run build`. On Linux without `DISPLAY`, the script re-execs
itself under `xvfb-run -a -s "-screen 0 1440x960x24"`. It launches
`apps/desktop` with the real built main/preload/renderer and Playwright
`_electron`, using a temporary `XDG_CONFIG_HOME` so it never touches user data.
On root it passes `--no-sandbox` only for Chromium's Chromium-sandbox limitation
(renderer retains `sandbox: true`).

Result: **19/19 checks passed** (`evaluation/outputs/desktop-smoke.json`):

1. Renderer loads the **LocalPilot Vision quick-scan Assistant** (`What do you see?` heading, title `LocalPilot Vision`, Quick scan / Screen orb / Phone link / Local model visible, no preset buttons, `appReady` handshake).
2. Renderer is isolated from Node (`require`, `process`, `Buffer`, `ipcRenderer` undefined) and exposes the narrow preload namespaces (`capture`, `clearLocalData`, `files`, `getConfig`, `models`, `onMenuNewConversation`, `quick`, `safe`, `session`, `store`, `updates`, `vision`).
3. Config resolves local VisionPsy2-850M with `@qvac/sdk@0.27.0` CPU runtime and `.models` paths.
4. Model cache state is exposed over IPC and desktop auto-update stays disabled in unpackaged dev builds.
5. Session tokens stay in memory when OS secure storage is unavailable (no `session.bin`).
6. IPC rejects unauthorized file reads and analysis requests with `INVALID_IMAGE`, distinct user/internal messages, and does not load the model.
7. Explicit `saveNote` writes markdown under app data mode 0600; multiline suggested command rejected.
8. **Real screen observation / change cache:** `capture.observe()` returned a real capture (`changed: true`), then a second observation of the unchanged screen returned `reused: true` with the same cached temp path and `difference ≤ 3%`.
9. **Floating orb window:** hiding the main window shows the 64×64 orb window (`surface=orb`, always-on-top, `Ctrl+Shift+Space` registered, tray available).
10. **Orb → screen chat → Escape:** clicking the real orb with an injected capture failure opens the 436px always-on-top screen chat (`surface=popup`) with real `Could not finish` error text; it does not take focus (`BrowserWindow.getFocusedWindow()` is not the chat); Escape collapses it, the orb returns, and no session/message is saved.
11. **Quick capture cancelled during hidden capture:** `quick.scan()` then `quick.collapse()` during the hidden delay aborts before popup/capture, restores the orb, leaves the model unloaded and saves zero conversations/messages/attachments.
12. **Local store + History:** a persisted conversation/message pair reloads, History lists the session, and opening it renders the LocalPilot Vision answer article and stores in `aura-store.json`.
13. **Open result:** Assistant shows the session title, `You asked`, the assistant observation sheet, answer actions and on-demand `Follow up on this capture` with zero permanent textboxes and zero preset tag buttons.
14. **Link phone:** opens the Devices & pairing dialog; Escape closes it.
15. **New capture** returns to the Assistant home (`What do you see?`).
16. Settings → Local AI shows `VisionPsy2-850M`, `Local GGUF files`, runtime `@qvac/sdk@0.27.0`, and model cache diagnostics; Escape closes dialog.
17. LocalPilot Vision Home dark is the single theme (`#0a0b0d` / `#ff5a14` / `#f5f5f0`); Settings shows the appearance note with no Light/Dark toggle and the popup overlay state stays `dark`.
18. Closing the main window hides it to the tray and shows the floating orb again while the app stays alive.
19. Zero uncaught page errors and zero console errors across all three windows.

Environment captured: Electron 39.8.10, Chromium 142.0.7444.265, Electron Node
22.22.1, Xvfb display `:99`.

Screenshots (real app under Xvfb, current Home dark design):
`evaluation/outputs/desktop-control.png` (Assistant home),
`desktop-intake.png` (capture intake), `desktop-preview.png` (full-size photo
preview dialog), `desktop-result.png` (Chat answer with Copy / Save note only),
`desktop-history.png` (History cards + selected session),
`desktop-history-empty.png`, `desktop-activity.png`, `desktop-settings.png`
(model diagnostics), `desktop-night.png` (Home dark palette check),
`desktop-orb.png` (64×64 orb) and `desktop-popup.png` (screen chat error state). The marketing copies live in
`design/daylights-optics/marketing/desktop/`.

Historical Daylights verification: `docs/DESIGN_SYSTEM.md`; design boards and
editable sources in `design/daylights-optics/`; `tests/mobile-design-system.test.ts`
enforces one token entry point and no hardcoded hex/font sizes outside it;
`apps/desktop/index.html` CSP allows the bundled `font-src 'self' data:` fonts;
Bricolage Grotesque + Instrument Sans licences are in
`design/daylights-optics/fonts/` and `apps/mobile/assets/fonts/`.

Notes: the smoke does not load or run the model (that would add minutes and is
covered by the evaluation runner). Popup loading/streaming/complete actions and
the multi-turn quick screen chat + follow-up store flow are covered in jsdom
tests (`tests/desktop-quick.test.tsx`, `tests/desktop-app.test.tsx`). Native file
picker/capture dialogs are not driven in Xvfb; their validation/allowlist and UI
flows are covered by unit tests and IPC checks.

### Mobile UI audit verification (RN Web preview harness)

Because Expo Simulators requires a paid EAS plan (`simulator:availability` →
`available:false` for `lintonsui`) and no device is attached, the redesigned
mobile components were rendered with a temporary react-native-web + Vite +
headless Chromium harness at 390×844 @2x (real component code, real Ionicons
font). 23 screenshots are committed under `docs/ui-audit/screens/` with a
before/after comparison at `docs/ui-audit/before-after.png`, and the audit is in
`docs/UI_AUDIT.md`. Playwright interaction checks passed: original-output
toggle + edit/save, handoff consent checkbox + `aria-checked`, pairing
confirmation success state, OTA up-to-date message, loading progressbar, and a
20-screen overflow/control-name/min-size sweep (no horizontal overflow, no
unnamed controls, min visual control 36×36 with 44pt hit-slop targets). This is
a rendered component check, not a native device test.

### Mobile capture-first companion verification (RN Web harness)

The phone app was restructured from chat into Assistant / History / Settings
(`docs/MOBILE_COMPANION.md`). Real mobile components were rendered with a
temporary react-native-web + Vite + headless Chromium harness at `390×844 @2x`
(real Ionicons font). Eight screens — Assistant empty/populated, History,
Session empty/intake/result/streaming, and Settings — rendered with zero
application errors and are saved under `docs/ui-audit/mobile-control/`. The
intake screen initially auto-scrolled to its bottom; the rendered check caught
it and the scroll effect was changed to only auto-scroll when new messages
arrive. `npm run typecheck -w @aura/mobile`, `npm run lint`, and mobile
Vitest suites pass. This is a rendered component check, not a native device
test.

### Mobile Screen orb + on-screen result sheet verification (native compile + RN Web harness)

The `0.4.0` Android release keeps the local Expo module
`apps/mobile/modules/aura-screen-orb` and adds the native bottom result sheet
(`ResultOverlayView`) plus the mobile cardless/editorial UI pass. Executed checks:

- `npx expo-modules-autolinking search --platform android` lists local module
  `aura-screen-orb` (`isLocal: true`).
- `npx expo prebuild --platform android --no-install` succeeds; generated app
  manifest includes `SYSTEM_ALERT_WINDOW`.
- `./gradlew :aura-screen-orb:compileDebugKotlin` — **BUILD SUCCESSFUL** for
  0.4.0 (one deprecation warning for `announceForAccessibility`; no errors).
  An earlier compile caught an `internal` visibility error on
  `OrbOverlayUpdate`; fixed before the successful build.
- `./gradlew :app:processDebugMainManifest` previously confirmed the merged
  manifest: `SYSTEM_ALERT_WINDOW`, `FOREGROUND_SERVICE`,
  `FOREGROUND_SERVICE_MEDIA_PROJECTION`, `POST_NOTIFICATIONS`,
  `AuraScreenOrbService` (`foregroundServiceType="mediaProjection"`) and
  non-exported `ScreenOrbActionReceiver`.
- Temporary react-native-web + Vite + headless Chromium harness (`390×844 @2x`,
  real mobile components, real tokens/Ionicons, synthetic settings image, mock
  controller data) rendered **18 screens/interactions** with zero application
  errors, saved under `docs/ui-audit/mobile-orb2/`: new open Assistant
  empty/populated/orb-on, History, Session empty/intake/result/streaming,
  follow-up sheet, Settings off/on and orb sheet click-through, and Screen orb
  setup/ready/on/error/unsupported/old-build notice states. Visual inspection
  confirmed no Recent results, no Photo/Document/Screen tags, no chat bubbles or
  boxed Instruction/Result cards.
- `npm run verify` — **pass (exit 0), 14 files / 115 tests**; mobile typecheck,
  lint and production build pass.
- `cd apps/mobile && npx expo export --platform android` — **pass (exit 0)**:
  1150 modules bundled to a 19 MB Hermes bundle + 390 KB `Ionicons.ttf`.
- **EAS preview APK 0.4.0** FINISHED (`dd11df86-81b2-40df-aebd-b1aac77121b3`,
  versionCode 4, 208 MB at `artifacts/aura-preview-0.4.0.apk`, SHA-256
  `1a9870bbd6d3f59b43ad5edafb4e83e94497e1afb307c877a3b0524c7124927a`); `aapt2`
  verified versionCode 4/versionName 0.4.0, targetSdk 36, permissions,
  `AuraScreenOrbService` (`foregroundServiceType=0x20` = mediaProjection) and
  `ScreenOrbActionReceiver` inside the APK. Quadruple-runtime OTA publish
  results (commit `d1333b4`): `0.1.0` `01a29486-164a-7e8b-a4fc-e9b8d6271eb8`,
  `0.2.0` `01a29488-4cde-7d7a-986b-74e6ee39a701`, `0.3.0`
  `01a2948a-731e-744b-a644-41afbd24b03c`, `0.4.0`
  `01a2948c-e54a-7156-8c76-0b26f0085a10`; manifest lookup HTTP 200 for all four.

**Not verified here:** the actual native `ResultOverlayView` rendered and
touch-dragged over other apps on a real Android compositor/OEM (bottom insets,
fling threshold, slide-in/out), background JS inference while the Activity is
paused and token streaming into the overlay, `Open in LocalPilot` handoff from
the sheet to the saved session, console dialogs, frame freshness/rotation, and
installing the 0.4.0 APK/OTA on a device. No device/emulator is attached to this
environment. Manual steps are in `docs/SCREEN_ORB.md` §5.

### Mobile dark instrument redesign verification (RN Web harness)

The Android UI was rebuilt to match the uploaded `LocalPilot Vision Home` project:
dark `#0A0B0D` canvas, `#141519` cards, `#24262C` borders, `#8C9BFF` blue icons
and `#FF5A14` orange actions. Executed checks:

- `npm run typecheck -w @aura/mobile`, `npm run lint`, and the mobile Vitest
  suites (`mobile-design-system`, `mobile-motion`, `mobile-ux`,
  `mobile-screen-orb`, `mobile-ota`) pass; `npm run verify` passes **18 files /
  138 tests** including the new palette and layout assertions.
- Temporary react-native-web + Vite + headless Chromium harness (`390×844 @2x`,
  real mobile components/tokens/Ionicons/fonts, mock controller data with the
  uploaded hand/bottle photos) rendered **9 states** with zero application
  errors, saved under `docs/ui-audit/mobile-dark/`:
  - `home-photo-scanner.png` — Photo scanner with orange Scan photo, Import
    from library, Screen orb toggle, Desktop link, dashed `No scans yet`.
  - `home-recent-scans.png` — real recent scans (bottle incomplete state,
    hand capture, yesterday capture).
  - `chat-answer.png` — photo, right-aligned `What this?` bubble,
    `LocalPilot Vision · On-device` answer, Copy / Share / Edit, rounded composer.
  - `chat-intake.png`, `chat-empty.png`.
  - `history.png` — Today / Yesterday cards, thumbnails, orange
    `Incomplete · 1h ago`.
  - `settings.png` — On-device AI `Not set up` + Set up pill, Screen orb,
    Sync sessions on, Desktop link, `1 / 2 / 1 / 1.6 MB` storage, Clear,
    Check for updates, version footer.
  - `welcome.png` and `screen-orb-sheet.png`.
- `cd apps/mobile && npx expo export --platform android` — **pass (exit 0)**:
  1,159 modules, 19 MB Hermes bundle, 9 assets (8 bundled Bricolage/Instrument
  fonts + Ionicons).
- The native Kotlin orb/result-sheet colours were recoloured to the dark palette
  in source, but no APK was rebuilt; existing `0.4.0` binaries keep their prior
  native overlay until a future native build.
- Preview OTA published for runtimes `0.1.0`–`0.4.0` from commit `e429f46`
  (updates `01a2c338-5eda-73bd-a662-35c0cdd33b13`, `01a2c33d-0380-7d07-b8db-3612df7bfacc`,
  `01a2c342-3a75-7121-b031-dba28568d129`, `01a2c346-0e26-7f32-8100-31312c8d38c0`).
  All four direct manifests and the preview-channel endpoint returned HTTP 200
  with matching update IDs, branch `preview`, 9 font assets and app name
  `LocalPilot Vision`; record `evaluation/outputs/mobile-ota-dark-home.json`.

### Mobile scan-flow + speed pass verification (29 Dec 2026)

- `npm run verify` pass — 18 files / **139 tests** (added provider GPU→CPU
  retry/thread forwarding test; updated mobile motion/UX assertions).
- RN Web harness: all 9 screens zero errors; draft image click opened the
  **Photo preview** sheet, chat image click opened the same sheet; Chat shows
  **Copy / Share** only (no Edit); dark UI screenshots refreshed in
  `docs/ui-audit/mobile-dark/`.
- Speed benchmark (`evaluation/outputs/mobile-speed-benchmark.json`, same VPS
  CPU-only host): case A with app prompt/config **23,592 ms** total,
  **13,597 ms** first token, 169 prompt tokens, 22 generated tokens vs old
  evaluation **247,311 ms** / **92,294 ms** first token / 668 prompt / 98
  generated — **10.48×** total and **6.79×** first-token speedups. Model load
  fell from 18.3 s to 18.4 s and is preloaded at app startup (off the request
  path). GPU is requested on Android and falls back to CPU on this non-GPU host
  (`backendDevice: cpu`); real phone GPU remains unverified.
- `cd apps/mobile && npx expo export --platform android` exit 0: 1,159 modules,
  19 MB Hermes bundle, 9 font assets; OTA bundle
  `_expo/static/js/android/index-22f60b15de708246f14e87f298c343df.hbc`.
- Preview OTA published for runtimes `0.1.0`–`0.4.0` from commit `40e41ec`:
  `0.1.0` `01a2c3c0-5d93-7555-885b-a4ce002ec10d`; `0.2.0` `01a2c3c4-9090-7d24-a78e-6adc66c59b25`; `0.3.0` `01a2c3c9-3843-758e-a321-c31215f7468c`; `0.4.0` `01a2c3cd-db7d-72ca-aac2-555ddeef2a8e`. All four direct manifests and the preview-channel endpoint
  returned HTTP 200 with matching IDs; record
  `evaluation/outputs/mobile-ota-speed-fix.json`.

### Chat keyboard + photo-source verification (2026-12-30)

- `npm run verify` pass — 18 files / **140 tests** (added composer
  keyboard-inset and camera/library chooser assertions in
  `tests/mobile-ux.test.ts`).
- RN Web harness: Chat **+** opened the **Add a photo** sheet with **Take
  photo** and **Choose from library**, zero console/page errors; screenshot
  `docs/ui-audit/mobile-dark/chat-add-photo.png`.
- `cd apps/mobile && npx expo export --platform android` exit 0: 1,160
  modules, 19 MB Hermes bundle, 9 font assets; OTA bundle `_expo/static/js/android/index-689efc8d7a5166a62a331cba6d800c0e.hbc`.
- Preview OTA published for runtimes `0.1.0`–`0.4.0` from commit `20c9ccd`:
  `0.1.0` `01a2c45f-a097-7a15-9db9-47b47a88ed52`; `0.2.0` `01a2c463-e9d7-710e-9400-a4991f732c26`; `0.3.0` `01a2c468-5452-79c0-82e9-aca5dc5afe1d`; `0.4.0` `01a2c46c-9246-7227-9b27-17c958ec5373`. All four direct manifests and the preview-channel endpoint
  returned HTTP 200 with matching IDs; record
  `evaluation/outputs/mobile-ota-keyboard-fix.json`. On-device keyboard lift
  and camera/library launch still require the user's phone test.

### Desktop 0.2.0 helper verification (30 Dec 2026)

- `npm run lint` pass (0 errors, 0 warnings).
- `npm run typecheck` pass — all workspaces including desktop `0.2.0`,
  mobile and studio.
- `npm run test` pass — **20 files / 150 tests** (new
  `tests/desktop-helper.test.tsx` with capture bar, window picker, snip overlay,
  waiting panel + Copy/Save note, stop/retry; AI backend reconciliation test;
  updated desktop speed test for cached-backend resolution and helper
  ownership; packaging version guard `0.2.0`).
- `npm run build` pass — desktop Vite renderer + main/preload esbuild, studio
  Vite build, mobile typecheck.
- `npm run smoke:desktop` pass — **13/13 checks** under Xvfb (1920×1080 host
  display; the capture assertion now reads the real captured dimensions instead
  of hard-coding 1440×900), zero page/console errors, report
  `evaluation/outputs/desktop-smoke.json`, screenshots
  `evaluation/outputs/helper-{setup,capture-bar,panel-waiting,window-picker,snip,panel-area-waiting,panel-history}.png`.
  Checks: Setup-only first run + orb off; isolated preload API; config
  `VisionPsy2-850M` / QVAC 0.27 / GPU default; model cache + dev update state;
  invalid IPC rejected without loading model; safe note + multiline command
  rejection; floating orb optional/tray/hotkey; capture bar → waiting panel with
  zero conversations/model load; real window picker + Escape; drag 480×300 area
  snip → cropped preview in panel; Finish setup hides window and persists
  `onboarded: true`; helper works with Setup hidden and recent scan opens from
  the main-process store; zero errors.
- Real-model check (not smoke, separate Xvfb run): main-process startup preload
  loaded VisionPsy2-850M once (status message `VisionPsy2-850M ready locally
  (32.8s load)`), Finish setup hid Setup, whole-screen capture waited for input,
  asking a question streamed a complete answer, store gained 1 conversation /
  2 messages / 1 attachment / 1 run, `backend.json` cached `{"device":"gpu"}`,
  recent scan reopened in the answer panel. This confirms the main-process
  worker lifecycle and backend cache end to end; timings on this shared CPU-only
  host are not a GPU benchmark.
- GitHub Actions run `52739250182` success (Windows 3m39s, Linux 1m51s,
  publish 49s); release `desktop-v0.2.0` with Windows 282,712,140 bytes and
  Linux 351,133,658 bytes plus blockmap/latest*.yml; all assets + release page
  HTTP 200. Record `evaluation/outputs/desktop-release-0.2.0.json`.

### Desktop 0.1.3 supplied-design verification (30 Dec 2026)

- `npm run verify` pass — **19 files / 144 tests** (desktop tests updated for the
  new Home, intake, chat, history, settings and quick-chat designs; speed test
  asserts `design-v2.css` and four-card SettingsPage).
- `npm run smoke:desktop` pass — **21/21 checks** under Xvfb, zero page/console
  errors: Home supplied design, empty History, capture intake + full-size preview
  + return Home, screen observation/cache, orb/popup (no focus stealing, Escape
  collapse, no junk session), History persistence, Chat result with Copy / Save
  note and no Edit + always-ready follow-up composer, Activity two columns,
  Pair phone dialog, four-card Settings (no Light/Dark toggles), single dark
  theme + popup sync, close-to-tray. Screenshots refreshed in
  `evaluation/outputs/desktop-*.png`; report `evaluation/outputs/desktop-smoke.json`.
- GitHub Actions run `52719640648` success (Windows 3m38s, Linux 1m40s, publish
  42s); release `desktop-v0.1.3` with Windows 282,714,133 bytes and Linux
  351,137,749 bytes plus blockmap/latest*.yml. Record
  `evaluation/outputs/desktop-release-0.1.3.json`.

### Desktop 0.1.2 project verification (30 Dec 2026)

- `npm run verify` pass — **19 files / 144 tests** (new
  `tests/desktop-speed.test.ts`; updated desktop answer/preview/theme tests and
  packaging version guard). Desktop build 0.1.2 (`dist/assets/index-*.js`
  753.76 kB, CSS 169.58 kB); studio build and mobile typecheck pass.
- `npm run smoke:desktop` pass — **22/22 checks** under Xvfb, zero page/console
  errors: Home dark palette (`#0a0b0d` / `#ff5a14` / `#f5f5f0`, `data-theme=dark`),
  History empty, intake + full-size preview dialog (Escape closes), screen
  observation/cache, orb + popup (no focus stealing, Escape collapse, no junk
  session), History, result view with **no Edit answer** and Copy / Save note
  visible, Activity, pairing, Settings diagnostics, single dark theme + popup
  sync, close-to-tray. Report `evaluation/outputs/desktop-smoke.json`.
- Desktop benchmark (`evaluation/outputs/desktop-speed-benchmark.json`):
  previous desktop config (`ctxSize 8192`, `imageMaxTokens 1024`, `predict 640`,
  CPU default, full prompt, 10/5000 history) exceeded the 600 s timeout on the
  same case A image; new config (`ctxSize 2048`, `imageMaxTokens 96`,
  `predict 48`, threads 4, GPU requested/fallback CPU, compact prompt, 2/1200
  history) completed in **34.99 s** (first token **14.90 s**, 172 prompt tokens,
  34 generated tokens, `backendDevice: cpu`) — **≥17.1× faster** lower bound.
- GitHub Actions release workflow run
  [`52689528785`](https://github.com/bolajiev/localpilot-vision/actions/runs/52689528785):
  conclusion `success`; Windows build 4m01s, Linux 1m36s, publish 30s.
  Release [`desktop-v0.1.2`](https://github.com/bolajiev/localpilot-vision/releases/tag/desktop-v0.1.2):
  `LocalPilot-Vision-0.1.2-Setup.exe` 282,711,105 bytes,
  `LocalPilot-Vision-0.1.2-linux-x86_64.AppImage` 351,133,659 bytes plus
  blockmap/`latest*.yml`. Record `evaluation/outputs/desktop-release-0.1.2.json`.
  The installers were built in CI; Windows was not launched on a Windows host
  here and mobile/desktop GPU speed still needs a real device test.

## 4. Real model evaluation (`npm run evaluate`)

Procedure (reproducible):

```bash
# requires .models/VisionPsy2-850M-q4_k_m-imat.gguf (+ mmproj) with hashes in README
npm run evaluate -- --dry-run     # sanity check paths/settings/prompts
npm run evaluate -- --out evaluation/outputs/qvac-eval.json
```

Runner (`scripts/run-evaluation.ts`) behavior:

- Checks both GGUF files exist, computes SHA-256 for model/projector and case
  images, records environment (platform/CPU/memory/Node), runtime
  (`@qvac/sdk@0.27.0`, `llamacpp-completion`, CPU, ctx 8192, image max tokens 512,
  etc.), and per-case timing/stats.
- Uses `buildPrompt(preset, question)` from `@aura/core` — verified byte-identical
  to the prompts sent (lengths 763/716/697).
- Loads the model once, runs cases A/B/C sequentially with `temperature: 0`,
  `repeatPenalty: 1`, `reasoningBudget: 0`, per-case `predict` 180/220/200,
  streaming events accumulated to text, then unloads.
- Exits non-zero if any case errors/empty; writes JSON regardless.

Recorded result (2026-12-19): load **18,271 ms**, total **732,377 ms**; A
247,311 ms (98 tokens), B 215,176 ms (102 tokens), C 250,110 ms (119 tokens);
all stop reason `eos`. Exact outputs and human review are in
`evaluation/RESULTS.md`; raw JSON/log in `evaluation/outputs/`. Outputs matched
a previous capture with the same config exactly.

The temporary/dry paths were also checked: `--dry-run` prints no model load;
`--out` writes the chosen path; missing model/image files produce a clear error.

## 5. Android JS bundle export

Executed in `apps/mobile`:

```bash
CI=1 npx expo export --platform android --output-dir /tmp/opencode/aura-expo-export
```

Result: **exit 0** (~69 s with bytecode). After the UI redesign (Ionicons +
safe-area adapter) and RN 0.88.2 alignment, `Android Bundled ...
apps/mobile/index.js` (1100+ modules); emitted `_expo/static/js/android/index-*.hbc`
(~19 MB), `Ionicons.ttf` (390 KB) and `metadata.json`, including
`expo-updates@58.0.24`. A compatibility export with
`AURA_RUNTIME_VERSION=0.1.0 npx expo export --platform android --no-bytecode`
also exited 0 (1145 modules, unminified JS 12 MB); inspecting the bundle showed
`safe-area.tsx` guards the native module with
`TurboModuleRegistry.get('RNCSafeAreaContext')` and only calls the lazy
`safe-area-native` module when present, so it is not evaluated on the 0.1.0
binary. `npx expo config --type public --json` emits `updates.url`,
`runtimeVersion: { policy: 'appVersion' }`, `extra.eas.projectId` and the
`expo-updates` plugin; with `AURA_RUNTIME_VERSION=0.1.0` the runtimeVersion is
`"0.1.0"`. See `docs/UPDATES.md`.

### EAS cloud prebuild/build and OTA publish (live)

The Expo token supplied by the user (account `lintonsui`) was used through
`EXPO_TOKEN` only; it was never written to repository files. Results:

- `eas init --account lintonsui --json --non-interactive` linked project
  `@lintonsui/aura` (`0a872acd-9d05-4718-96ed-36bc68568912`), wrote
  `extra.eas.projectId` + `owner` to `apps/mobile/app.json`.
- **Preview APK build FINISHED** (`5dda86e8-5767-4b5a-adda-963fc6d90926`,
  2026-12-19T20:54:22Z): EAS created the remote keystore and `preview`
  channel/branch, ran prebuild (tree-shaken QVAC worker, 39 android-arm64 native
  addon files), Metro (1106 modules), Gradle `assembleRelease` (R8/lint) and
  uploaded the artifact. Downloaded APK: **207 MB**, SHA-256
  `9c51c39103af8d1b695701ea2123f17e8f577cc010973483d8e159172ff146bd`,
  632 zip entries including `lib/arm64-v8a/libbare-kit.so` and QVAC addon libs.
  Temporary local copy used for native-module inspection (`ExpoFontLoader` and
  `ExpoAsset` confirmed present; `react-native-safe-area-context` absent).
- Fixes discovered across cloud attempts and committed:
  1. Tree-shaken `apps/mobile/qvac.config.json` (`@qvac/sdk/llamacpp-completion/plugin`
     only, `includeAudioDecoder: false`) + exact-pinned
     `@qvac/fabric-android-arm64@0.38.0` / `@qvac/fabric-ios@0.38.0` (missing
     host platform packages had failed prebuild).
  2. `apps/mobile/plugins/withBareKitCompileSdk.js` config plugin raises
     `react-native-bare-kit@0.17.1` `compileSdk 34 → 37` (AGP 9 required ≥36);
     local `expo prebuild --platform android --no-install` passed first to
     confirm.
  3. Aligned React Native to Expo SDK 58's expected `0.88.2` (and React
     `19.3.0`); `0.89.1`'s generated `MainActivity.kt` referenced the removed
     `DefaultNewArchitectureEntryPoint.fabricEnabled`.
- **EAS Update published**: `eas update --branch preview --message "AURA preview
  OTA update (first publish)" --non-interactive --json` exited 0 after bundling
  iOS (79.8 s) and Android and uploading 2 app bundles. Android update
  `01a2901c-caaa-7e3d-9c91-01e3b1070fc2`, iOS update
  `01a2901c-caaa-7e75-9572-7201a367c433`, group
  `bab3fc80-814d-4797-8a1b-3213ee7712fc`, branch `preview`, runtimeVersion
  `0.1.0`, manifest
  `https://u.expo.dev/update/01a2901c-caaa-7e3d-9c91-01e3b1070fc2`.
  The npm update scripts now pass `--platform android` to skip the iOS bundle
  for Android-only updates. **Not verified:** installing the APK on a physical
  device and watching it fetch/reload the published update (no device attached).
- **2026-12-20 — everyday-user simplification + faster answers (commit `caa3723`):**
  removed technical/tutorial copy from primary chat, added photo-first send with
  default questions and a compact Chat options sheet, and reduced mobile
  inference budget (`ctxSize` 4096, `imageMaxTokens` 512, `predict` 160,
  follow-up history 2 messages / 1200 chars, none for a new photo). `npm run
  verify` passed: 13 files / 106 tests. New screenshots: `docs/ui-audit/simplified/`.
- **2026-12-27 — Slim desktop packages (0.1.1):** replaced electron-builder's workspace-wide collection with `scripts/package-desktop.mjs`: isolated staging copy of the desktop bundle + only the `@qvac/sdk` runtime closure; custom Bare `qvac-worker.mjs` registering only `llmPlugin`; pruning of unused QVAC engines, `bare-ffmpeg`, mobile/Expo dependencies, foreign-OS prebuilds, maps/types and extra Electron locales; `asar: false` so bare-sidecar can spawn real native binaries. Linux AppImage dropped from ~974 MB to 351 MB and Windows installer from 792 MB to 282 MB (release `desktop-v0.1.1`, ~64% smaller). Pruned staged runtime loaded the real 850M model in 29.4 s inside the packaged Linux app. `npm run verify` passes 17 files / 130 tests; smoke 19/19. `npm run verify` passes 17 files / 130 tests; smoke passes 19/19.
- **2026-12-23 — Desktop screen chat: multi-turn, non-focus-stealing + remembered drag:**
  replaced the one-shot popup interaction with a compact multi-turn screen chat
  (`QuickPopup`, `quick-overlay.ts` reducer): `showInactive`/`acceptFirstMouse`
  so opening/streaming never steals keyboard focus, an always-ready composer
  (can draft while busy; Stop cancels/closes), thread history, header drag with
  persisted position, captured-frame thumbnail context, Scan screen again, and
  per-turn real loading/streaming/complete/error states. Added a 40 ms scan
  handoff guard, cancellation during hidden capture, and a main-process
  `quickScanId` gate on `vision:analyze` so immediate collapse never starts
  model loading. Documented
  the desktop OTA/release path (electron-updater HTTPS feed + signed NSIS
  installer; not live yet). `npm run verify` passed (16 files / 128 tests);
  `npm run smoke:desktop` passed **19/19** under Xvfb including chat-not-focused
  and real orb click → error chat → Escape collapse. Multi-turn/streaming/error/
  light chat layouts inspected in the built Electron popup. Windows focus/drag/
  hosted OTA still require Windows host + feed.
- **2026-12-22 — Desktop quick-scan orb, floating answer popup + open cardless Assistant:**
  replaced the compact 430×680 assistant and boxed control-centre dashboard with
  separate frameless orb/popup windows (tray + `Ctrl+Shift+Space`, hide-before-
  capture, 180 ms compositor delay, real loading/streaming/complete/error states,
  Copy / inline follow-up / Open in app, Escape/Stop rollback), `persistCapture`
  copy semantics for the screen-diff cache, close-to-tray, and an open editorial
  Assistant/History/Activity shell (no preset tags/composer/cards; CSS motion with
  reduced-motion support). `npm run verify` passed (16 files / 126 tests, build
  pass); `npm run smoke:desktop` passed **19/19** checks under Xvfb with new
  screenshots `evaluation/outputs/desktop-{control,result,history,orb,popup,settings,light}.png`.
  Real Windows tray/transparency/hotkey/pointer behavior remains pending a Windows
  host; real-model inference through the popup was not run in smoke (same engine
  path covered by evaluation).
- **2026-12-20 — LocalPilot Vision desktop control centre (commit `89e2a10`):**
  Electron shell replaced with control rail + task stage rail + screen context
  cache + structured result + activity feed + History view; added real
  `capture:observe` change detection/cache and compact window mode via
  `window:set-mode` + global shortcut. `npm run smoke:desktop` passed **16/16**
  checks under Xvfb; `npm run test` passed **13 files / 106 tests**; screenshots:
  `evaluation/outputs/desktop-{control,result,history,compact,settings,light}.png`.
  Mobile companion wording/navigation updated (same LocalPilot Vision brand and
  integrated bottom bar), and published via dual-runtime OTA (runtime `0.1.0`
  update `01a29387-225c-7bcd-97d3-08f7e653c9a6`; runtime `0.2.0` update
  `01a29389-4129-7a5e-867d-dec5fd58de78`; manifest endpoint HTTP 200 for both).
  Windows-native visual/hotkey/IME verification remains pending a Windows host.
  Published to runtime `0.1.0` and `0.2.0` via `scripts/publish-ota.mjs` (see
  `docs/UPDATES.md` for update IDs).
- **2026-12-20 — redesigned UI + OTA compatibility:** preview APK `0.2.0`
  finished (`b2790e80-27b4-44f8-9bfd-e055262d4206`, 208 MB, SHA-256
  `c3de45c53d5ce6742be462749848e522e19b1d87e43bec3d474834f703f5cf8e`, contains
  safe-area-context native lib + Ionicons); earlier update `01a2929c-d2a0-7b5b-8711-e4e50ef38090`
  first published runtime `0.2.0`; commit `5d639cf` added the optional safe-area
  adapter and `scripts/publish-ota.mjs`, publishing the same redesigned bundle
  to runtime `0.1.0` (`01a292d9-426e-7ecb-aa3b-add99a6d9788`) and runtime `0.2.0`
  (`01a292db-5b49-7843-9eed-7638d026c6fe`). Manifest endpoint verification for
  both runtimes is recorded in §1 above; on-device apply remains pending hardware.
Required QVAC Expo peers (`expo-device@~58.0.5`,
`expo-build-properties@~58.0.12`, `react-native-bare-kit@^0.17.1`) were added to
`apps/mobile/package.json`; previously bundling failed resolving `expo-device`.
The `@qvac/sdk/expo-plugin` config plugin was added to `app.json` and resolves in
`npx expo config --type public`.

Warnings during export (not failures): `@qvac/sdk` package.json references
`./worker.mobile` → `dist/worker-mobile/index.js`, which does not exist until
the Expo config plugin runs during native prebuild. That is expected for a
JS-only export but means the native worker bundle was not generated/tested here.

## 6. Limitations of automated coverage

- No mounted React Native tests (`@testing-library/react-native` absent);
  mobile hook/screens rely on shared package tests, TypeScript, bundle export,
  rendered RN Web harness checks, native Kotlin compilation/manifest merge, and
  manual device protocol. Android overlay/MediaProjection runtime behaviour
  cannot be exercised on this headless Linux host.
- Tests use mocked Supabase clients; SQL statically tested, not executed in
  Postgres. A migration syntax/runtime error would not be caught by static tests.
- Electron smoke runs headless Xvfb with root `--no-sandbox` workaround; Windows
  sandbox/DPAPI/GPU behaviors are untested.
- Evaluation sample is 3 synthetic cases (see RESULTS limits).

## 7. Manual verification protocol for hardware/live services

Run these where the hardware/credentials exist and record results; none were run
in this environment.

**A. Physical Android (Expo + QVAC)**

1. Install Android Studio/SDK, connect a supported physical device (arm64),
   `npx expo prebuild --platform android --clean` (runs QVAC worker bundle
   plugin; requires network for the first model fetch), then
   `npm run android -w @aura/mobile` or `eas build --profile development`.
2. First launch: onboarding, create conversation with Understand; pick a camera
   photo and a library image; observe model download progress, local inference
   status, streaming tokens, cancel mid-run, retry.
3. Read preset on a blurry label: verify uncertainty wording, field extraction,
   edit answer, view original; verify run metadata in Settings diagnostics.
4. Workflow: clear local data, confirm store/files reset; verify airplane-mode
   local inference behavior (after model is cached) and honest error if not.
5. Pairing: on desktop create pairing QR; scan on phone; confirm device; send
   handoff desktop→phone and phone→desktop; verify context continues both ways.
6. Image consent: start handoff without ticking image (image stays local on
   source); tick image + confirm upload; verify other device downloads via signed
   URL and shows "Shared"; verify revoking the phone blocks sync.
7. Verify tokens survive app restart (SecureStore) and check no plaintext token
   in app logs.
8. Screen orb (0.4.0 APK): complete the manual checklist in
   `docs/SCREEN_ORB.md` §5 — allow Display over other apps, turn on the orb,
   grant Android screen capture, tap the orb over another app, confirm the app
   does **not** open and a `Screen result` sheet pops up over the current app
   with real loading then streamed answer, drag the sheet down to dismiss and
   confirm the orb returns, test Copy and Open in LocalPilot, check History has
   the scan while Assistant has no Recent results/tags, then turn it off from
   the notification and Settings.

**B. Windows desktop**

1. On Windows x64 with Node 22.17+: `npm install --legacy-peer-deps`,
   `npm run build -w @aura/desktop`, `npm run dist:win -w @aura/desktop`; install
   `AURA-0.1.0-Setup.exe` or run unpacked build; confirm the installer is small
   (no GGUF bundled) and Welcome offers **Download model (550.6 MB)** into
   `<userData>/models` with SHA-256 verification (or set env paths).
2. Launch: verify window, CSP console free of errors, no Node globals in
   devtools renderer, Local AI diagnostics shows local files; run a real image
   through Understand/Read/Work (first CPU inference may take minutes; test GPU
   env `AURA_MODEL_DEVICE=gpu` only if supported by QVAC backend).
3. Attach JPEG/PNG/WebP up to 25 MB, multi-image up to 4, capture screen/window
   with preview, verify temp cleanup; try arbitrary path via devtools IPC
   (should be `INVALID_IMAGE`).
4. Edit answer and verify original retained; copy text/save note/copy suggested
   command confirmation dialogs; verify command is copied and not executed;
   multiline command rejected.
5. Sign in with Supabase; verify DPAPI (`secureStorageAvailable: true`,
   `session.bin` created encrypted); restart app and confirm session restored;
   then test handoff pairing with physical Android both directions, revocation,
   offline sync failure/retry, explicit image upload/download/delete.
6. **Model cache + auto-update:** on a fresh profile download the model once
   (Settings → Local AI cache card shows source userData and cache folder);
   verify files in `<userData>/models` and that relaunch does not download.
   Publish v0.1.1 to a real HTTPS generic feed (`latest.yml` + installer) or
   GitHub Releases, set `AURA_UPDATE_URL` if overriding, then Check for updates
   → Download → Restart & install. Confirm conversations/settings/model cache
   survive and no model re-download occurs. Test cancel during a model download
   and an interrupted/corrupt download (checksum rejection).

**C. Live Supabase**

1. `supabase db push`, `supabase functions deploy delete-account`; configure
   desktop `.env` and mobile env/override.
2. Create two users; verify each cannot select/update the other's rows/objects
   via Supabase SQL/API with user JWTs (RLS negative tests) and cannot access
   unsigned/public attachment URLs.
3. Verify pairing token expiry (5 min), single use, reuse rejection, revoked
   device write rejection, pairing rate limit (>10 in 5 min).
4. Verify message edit timestamp guard: older edit does not overwrite newer;
   `original_content` preserved; deletes clean storage objects.
5. Invoke `delete-account` Edge Function with a test account JWT; confirm auth
   user, profile, and storage objects removed and service key never reaches
   clients.
