# Builds, Over-the-Air Updates and Model Cache

This document explains how to build AURA with Expo, ship updates without a full
rebuild, and avoid re-downloading VisionPsy2 model files on every update — for
both the Android app and the desktop app.

> **Desktop 0.2.0 is live (30 Dec 2026):** turns the Electron app into a main-process **tray helper**. **Setup & settings** is the only main window; `Ctrl+Shift+Space` or the tray opens a tiny opaque capture bar (**Screen / Window / Area / Image**); the answer panel waits with preview, input and quick chips until you ask, then streams the local answer with Copy / Save note, follow-up, Stop and Try again. Screenshot **Area** is a frozen-screen drag snip with DPR crop. Recent scans live in the tray; the floating orb is optional and off by default. VisionPsy2-850M is preloaded once in the main process and the resolved GPU/CPU backend is cached in `userData/backend.json`. Download `LocalPilot-Vision-0.2.0-Setup.exe` (282.7 MB) or `LocalPilot-Vision-0.2.0-linux-x86_64.AppImage` (351.1 MB) from [desktop-v0.2.0](https://github.com/bolajiev/localpilot-vision/releases/tag/desktop-v0.2.0). Record `evaluation/outputs/desktop-release-0.2.0.json`.

> **Desktop 0.1.3 (previous):** applies the user-uploaded **LocalPilot Vision desktop design project** (Home, Capture intake, Chat result, History, Activity, four-card Settings, dialogs, Screen orb + screen chat) to the real Electron app — cleaner rail/topbar, simplified Home scanner card, full Preview/Retake intake, always-ready follow-up composer, no Edit UI, no Light/Dark switch. Download `LocalPilot-Vision-0.1.3-Setup.exe` (282.7 MB) or `LocalPilot-Vision-0.1.3-linux-x86_64.AppImage` (351.1 MB) from [desktop-v0.1.3](https://github.com/bolajiev/localpilot-vision/releases/tag/desktop-v0.1.3). Record `evaluation/outputs/desktop-release-0.1.3.json`.

> **Desktop 0.1.2 is live (30 Dec 2026):** the Electron desktop app now uses the same **LocalPilot Vision Home dark** rules as Android plus the faster-reply pass (GPU default with CPU fallback, 4 threads, 96 image tokens / 48 reply tokens / 2048 context, compact prompts, bounded follow-up history, eager preload), **Copy / Save note only** (Edit removed) and full-size photo preview. Download `LocalPilot-Vision-0.1.2-Setup.exe` (282.7 MB) or `LocalPilot-Vision-0.1.2-linux-x86_64.AppImage` (351.1 MB) from [desktop-v0.1.2](https://github.com/bolajiev/localpilot-vision/releases/tag/desktop-v0.1.2). Details in the live release section and `evaluation/outputs/desktop-release-0.1.2.json`. Desktop auto-update remains manual GitHub Releases (feed not configured).

> **Chat keyboard + photo-source fixes — Android preview OTA is live (2026-12-30):** a JS-only EAS Update was published to the `preview` branch for runtimes **0.1.0, 0.2.0, 0.3.0 and 0.4.0** from source commit `20c9ccd` (message “Fix keyboard covering chat input and add camera/library chooser”; 9 font assets; IDs in the live-results section and `evaluation/outputs/mobile-ota-keyboard-fix.json`). All four manifests returned HTTP 200 with matching update IDs. Open the installed preview app → Settings → App updates → Check for updates, or relaunch. **No new APK was built** — existing binaries already target SDK 36 and contain the Android edge-to-edge/IME behavior; desktop 0.1.2 followed separately.

> **Mobile scan-flow + speed fixes — Android preview OTA is live (29 Dec 2026):** approved via “start making changes in app use OTA as we agreed”, a JS-only EAS Update was published to the `preview` branch for runtimes **0.1.0, 0.2.0, 0.3.0 and 0.4.0** from source commit `40e41ec` (message “Faster local scans, fresh-session fix, image preview, no Edit button”; 9 font assets; IDs in the live-results section and `evaluation/outputs/mobile-ota-speed-fix.json`). All four manifests returned HTTP 200 with matching update IDs. Open the installed preview app → Settings → App updates → Check for updates, or relaunch. **No new APK was built**; GPU acceleration uses the Vulkan/OpenCL libs already in the APK. Desktop 0.1.2 followed separately.

> **LocalPilot Vision Home dark instrument UI — Android preview OTA is live (29 Dec 2026):** approved by the user (“Ok start making changes in app use OTA as we agreed 👍”), a JS-only EAS Update was published to the `preview` branch for runtimes **0.1.0, 0.2.0, 0.3.0 and 0.4.0** from source commit `e429f46` (same bundle, 8 bundled fonts + Ionicons; IDs in the live-results section and `evaluation/outputs/mobile-ota-dark-home.json`). All four manifest lookups returned HTTP 200 with matching update IDs. Open the installed preview app → Settings → App updates → Check for updates, or relaunch. **No new APK was built**, so the existing `0.4.0` binary keeps its previous native orb/result-sheet overlay and app icon until a future native build (the Kotlin overlay source is recoloured to the dark palette); the app screens themselves use the new dark UI. Desktop 0.1.2 followed separately.

> **Daylights Optics — Android preview OTA is live (28 Dec 2026):** after explicit approval, a JS-only EAS Update was published to the `preview` branch for runtimes **0.1.0, 0.2.0, 0.3.0 and 0.4.0** (same bundle; 8 bundled fonts + Ionicons; IDs in the live-results section and `evaluation/outputs/mobile-ota-daylights.json`). All four manifest lookups returned HTTP 200 with matching `expo-update-id`. Open LocalPilot Vision on the installed preview APK (Settings → App updates → Check for updates, or relaunch) to test. **No new APK was built**, so the new app/adaptive icon and the Daylights native orb/result-sheet palette are still source-only until a future native build; existing `0.4.0` shows the new Daylights JS UI over its current native overlay. Physical-device load remains for your phone test. Desktop Daylights was deferred at that time — superseded by desktop 0.1.2.

## TL;DR

| Question | Answer |
| --- | --- |
| Can we build the Android app with Expo? | **Yes — EAS cloud preview APK builds finish successfully.** The latest **0.4.0 Screen orb on-screen result sheet** preview build is recorded below (`@lintonsui/aura`): versionCode 4, 208 MB, APK manifest verified with `aapt2`. `eas.json` defines `production` (AAB). Desktop **0.2.0** (tray helper) is live on GitHub Releases. |
| Can mobile updates ship without rebuilding? | **Yes — verified publishing to EAS**: for JS/UI/copy/prompt changes via **EAS Update** (`expo-updates` + `app.config.js`). The latest 0.4.0 JS/UI bundle is published to the `preview` branch for **runtime `0.1.0`, `0.2.0`, `0.3.0` and `0.4.0`**; older binaries receive compatible JS through the optional safe-area adapter and Screen orb native-module guard. Settings → **App updates (over the air)** checks/downloads/reloads; `ON_LOAD` checks on launch. Native code/dependency changes still require a new build with a higher app version. |
| Does the floating Screen orb / on-screen answer sheet need a new build? | **Yes — the on-screen answer sheet needs the 0.4.0 APK (versionCode 4).** `ResultOverlayView` + streaming overlay bridge are native; `0.3.0` falls back to opening LocalPilot Vision for the scan; `0.1.0`/`0.2.0` show an honest unavailable notice. After installing 0.4.0, UI/logic changes remain OTA. |
| Does mobile re-download the model on updates? | No for Android app updates/OTA JS updates: QVAC stores its `.qvac` cache under `Paths.document` (persistent app documents) and OTA replaces only the JS bundle. Uninstalling or clearing app data removes it. |
| Can PC updates arrive without manual reinstall? | Yes in packaged builds via **electron-updater**: Settings → **App updates (over the air)** check → download → restart & install; optional silent check on launch. This is the desktop equivalent of OTA (the app shell is a signed installer update, not remote HTML). |
| Does PC re-download the model on updates? | No. Models are no longer bundled in the installer (`extraResources` removed). They download once into `<userData>/models` (verified SHA-256) and app updates replace only the install directory, leaving userData intact. |
| What is unverified here? | Installing/launching the APK and on-device inference/model-cache checks (no Android device attached), live desktop auto-update from a packaged feed (no code-signing certs/release server/Windows host), and in-app application of a downloaded OTA update (no device). EAS cloud build itself succeeded with the supplied Expo token. |

---

## 1. Mobile: Expo builds + OTA updates

### Configuration in this repo

- `apps/mobile/eas.json`:
  - `preview`: internal distribution APK, channel `preview`.
  - `production`: Android App Bundle, channel `production`, `autoIncrement` version.
- `apps/mobile/app.config.js` extends `app.json`:
  - When `EXPO_UPDATES_URL` is set or `extra.eas.projectId` is linked (this repo
    has the project ID), adds `updates` (`url`, `enabled: true`,
    `checkAutomatically: 'ON_LOAD'`, `fallbackToCacheTimeout: 0`),
    `runtimeVersion: { policy: 'appVersion' }`, and the `expo-updates` plugin.
  - When `EAS_PROJECT_ID` is set, adds `extra.eas.projectId`. Without a URL or
    linked project ID, updates stay disabled so local dev/export flows keep
    working.
  - `AURA_RUNTIME_VERSION` (set only while publishing OTA updates) overrides
    `runtimeVersion` with a literal runtime string so a compatible JS bundle
    can be published to an older installed binary's runtime (for example
    `0.1.0`) while app builds continue to use the `appVersion` policy.
- `apps/mobile/app.json` → `expo.extra.aura.otaRuntimes` lists every installed
  binary runtime the current JS bundle safely supports:
  `["0.1.0", "0.2.0", "0.3.0", "0.4.0"]`.
  `0.3.0` added the native Screen orb module/permissions; `0.4.0` adds the
  native bottom result sheet and drag-down dismissal. `0.1.0`/`0.2.0` show the
  orb unavailable notice; `0.3.0` uses the older open-the-app fallback.
- `apps/mobile/scripts/publish-ota.mjs` is wired to
  `npm run eas:update:preview -w @aura/mobile` and
  `npm run eas:update:production -w @aura/mobile`; it passes `--environment preview`
  (or `production`) for current EAS CLI non-interactive mode and, when
  `EXPO_TOKEN` is unset, reads a server-side `~/.config/aura/expo.env` (mode
  0600, never committed; override path with `AURA_EXPO_ENV`). It publishes the same
  committed JS bundle once per runtime in `otaRuntimes` (override with
  `AURA_OTA_RUNTIMES=...`), passing `AURA_RUNTIME_VERSION=<runtime>` and
  `--platform android` by default. No manual dual run or APK reinstall is
  needed for JS/UI changes.
- `apps/mobile/modules/aura-screen-orb` is a local Expo module (autolinked
  from `apps/mobile/modules/`, no new npm native dependency) providing the
  floating overlay orb and single-consent `MediaProjection` foreground service
  (`AuraScreenOrbService`, `foregroundServiceType="mediaProjection"`,
  `OrbOverlayView`, `ResultOverlayView`, `ScreenOrbActionReceiver`). Its manifest
  adds `SYSTEM_ALERT_WINDOW`, `FOREGROUND_SERVICE`,
  `FOREGROUND_SERVICE_MEDIA_PROJECTION` and `POST_NOTIFICATIONS`; app version
  is `0.4.0` / Android `versionCode 4` (own runtime `0.4.0`). `0.4.0` adds the
  inline bottom result sheet (`updateResultOverlayAsync`,
  `consumePendingOpenSessionAsync`, drag-down/chevron dismissal, Copy/Open) so a
  scan no longer launches the Activity. JS loads the native module optionally
  only on Android (`src/services/screen-orb.ts`), so older binaries still run
  the bundle: `0.3.0` uses the open-the-app fallback, `0.1.0`/`0.2.0` show “not
  available in this build”. Local verification: autolinking lists
  `aura-screen-orb`, `npx expo prebuild --platform android --no-install`
  succeeds, `./gradlew :aura-screen-orb:compileDebugKotlin` **BUILD SUCCESSFUL**
  for 0.4.0 (one deprecation warning), earlier
  `:app:processDebugMainManifest` populated the merged manifest with all
  permissions plus the service/receiver.
- `apps/mobile/src/components/safe-area.tsx` is the OTA compatibility seam:
  at module load it checks `TurboModuleRegistry.get('RNCSafeAreaContext')`,
  lazily requires `react-native-safe-area-context` only when the native module
  exists, and otherwise uses a JS fallback (Android status-bar height for top
  and 16 dp bottom inset). Every screen/primitive imports `useSafeAreaInsets`
  from this adapter; a test forbids direct safe-area-context imports elsewhere.
  Ionicons works on the 0.1.0 binary because Expo SDK 58 already embedded the
  `ExpoFontLoader` and `ExpoAsset` native modules (verified in the 0.1.0 APK);
  `react-native-safe-area-context` was the only new native module added in
  0.2.0, and is now optional at runtime.
- `expo-updates@~58.0.24` is a dependency.
- `apps/mobile/src/services/updates.ts` wraps `checkForUpdateAsync`,
  `fetchUpdateAsync`, `reloadAsync`, and status metadata.
- Settings → **App updates (over the air)** shows channel/runtime/update id, a
  **Check for updates** button, and **Reload to apply update** after download.
  A reload is never automatic while an analysis is in progress.

### First-time setup (already linked for `@lintonsui/aura`)

The Expo project is linked: `owner: lintonsui`, project ID
`0a872acd-9d05-4718-96ed-36bc68568912`, stored in `apps/mobile/app.json`
(`extra.eas.projectId`). `app.config.js` derives `EXPO_UPDATES_URL` from that
project ID automatically, so no extra env vars are required for updates or
builds after authentication:

```bash
cd apps/mobile
npx eas-cli@latest login         # or export EXPO_TOKEN=<your-expo-token>
# only needed if you want a different Expo project:
# npx eas-cli@latest init
```

### Build the Android app

```bash
cd apps/mobile
# preview APK for a physical phone (internal distribution)
npm run eas:build:preview
# or production AAB for Play Store / release channel
npm run eas:build:production
```

You can also build the native project locally (requires Android Studio/SDK/NDK):

```bash
cd apps/mobile
npx expo prebuild --platform android --clean   # runs @qvac/sdk/expo-plugin worker bundling
npm run android -w @aura/mobile
```

### Ship an OTA JS/UI update (no rebuild)

Commit the change first so EAS records its git commit, authenticate with
`EXPO_TOKEN` or `npx eas-cli@latest login`, then run from the repo root:

```bash
npm run eas:update:preview -w @aura/mobile
# custom message / subset of runtimes if needed:
node apps/mobile/scripts/publish-ota.mjs --branch preview --message "Polish settings copy"
AURA_OTA_RUNTIMES=0.2.0 npm run eas:update:preview -w @aura/mobile
# production builds use the production branch:
npm run eas:update:production -w @aura/mobile
```

The script publishes the current JS bundle once to each runtime listed in
`app.json` `expo.extra.aura.otaRuntimes` (`0.1.0`, `0.2.0` and `0.3.0` today). Installed
preview/production builds with a matching `runtimeVersion` pick up the update
on next launch (`ON_LOAD`) or when the user taps **Check for updates** in
Settings → **App updates (over the air)** and then **Reload to apply update**.
That means existing 0.1.0/0.2.0 preview installs and a new 0.3.0 preview install
receive compatible JS/UI/copy/logic changes; no new APK is required for JS/UI
changes after installing 0.3.0. Native features such as the floating Screen orb
still require the 0.3.0 APK (its optional-module guard keeps older binaries safe).

**What OTA can and cannot change**

- **Can:** React/TypeScript UI, styling, copy, prompts, sync logic, schema
  handling — anything in the JS bundle within a supported `runtimeVersion`.
  This is the path for every future UI/UX or business-logic change.
- **Compatibility guardrails while `0.1.0` is listed in `otaRuntimes`:**
  import safe-area insets only from `src/components/safe-area.tsx`; do not add
  a new native dependency or import one directly (0.1.0 only has the Expo SDK 58
  modules embedded in that APK). On 0.1.0 the JS fallback uses Android status-bar
  height and 16 dp bottom padding; 0.2.0+ uses native `safe-area-context` insets.
- **Cannot:** native code/dependencies, permissions, config plugins, Expo SDK
  upgrades, QVAC native worker changes, the app's version code. For those,
  bump `version`/`android.versionCode` in `app.json`, remove incompatible
  runtime strings from `otaRuntimes`, build a new binary, and publish future
  OTA updates to the new runtime plus any still-compatible older runtimes.
- **Model stays cached:** OTA updates are stored by expo-updates separately and
  replace only the JS/assets bundle. App documents are untouched, so
  VisionPsy2's downloaded model (cached by QVAC under `Paths.document/.qvac`)
  is reused. AURA's own **Clear local data** button deletes only its `aura/`
  folders, not the QVAC model cache.

Source references: `@qvac/sdk/dist/src/client/rpc/expo-home-dir.js` returns
`Paths.document` as the worker home, and
`@qvac/sdk/dist/src/client/rpc/expo-rpc-client.js` passes it to worker init
(the SDK describes it as "Folder the worker keeps `.qvac` in").

---

## 2. Desktop: model cache + auto-update

### Model cache (`apps/desktop/electron/main/model-manager.ts`)

Resolution order for each GGUF file (`VisionPsy2-850M-q4_k_m-imat.gguf`,
`mmproj-VisionPsy2-850M-q8.gguf`):

1. `AURA_MODEL_PATH` / `AURA_MMPROJ_PATH` environment overrides (if valid).
2. **Persistent cache:** `<userData>/models/` (mode 0600).
3. Legacy read-only `resources/models/` (if an older bundle shipped them).
4. Development `.models/` folders (repo root, cwd, `../../.models`).

- **Packaged installers no longer bundle models**: `extraResources` for
  `.models` was removed from `apps/desktop/package.json`, keeping installers and
  every app update small (~577 MB / 550.6 MiB saved per update).
- On a fresh packaged install, Welcome and Settings → **Local AI** show
  **Download model (550.6 MB)**. The main process streams both files from
  Hugging Face into `<userData>/models/<file>.part`, reports progress over IPC
  (`models:state`), verifies **exact byte size + SHA-256**, then atomically
  renames to the final cache path. Cancel is supported and cleans `.part`.
- Subsequent launches, repeated downloads, and app updates detect the cached
  files by size and reuse them immediately — no network call (`ModelManager`
  tests assert this, including a new `ModelManager` instance simulating an
  updated launch).
- `VisionEngine` resolves paths through the manager lazily, so a model
  downloaded after launch is used for the first analysis without restarting.
- If files are not cached and the user chooses **Load model now**, the QVAC SDK
  registry fallback still works (its own cache is also persistent); the
  in-app one-time download is the preferred, progress-visible path.
- `clearLocalData` clears conversations/attachments/notes/temp but preserves
  `<userData>/models` (uninstalling or deleting app data removes it).

### Desktop auto-update (`apps/desktop/electron/main/update-manager.ts`)

- Uses `electron-updater@6.8.11` (bundled into `dist-electron/main.mjs`) with
  `autoDownload = false`, `autoInstallOnAppQuit = true`.
- **Packaged builds only.** Development builds (and the Electron smoke run)
  report `status: "disabled"` through the `updates` preload/IPC namespace.
- Update feed configuration:
  - `AURA_UPDATE_URL=https://your-host/aura/` at runtime overrides the feed
    (`setFeedURL({ provider: 'generic', url, channel: 'latest' })`), or
  - the `app-update.yml` generated from `apps/desktop/package.json` `build.publish`.
    The repo ships a placeholder generic URL
    `https://updates.example.invalid/aura` — **replace it** with your own HTTPS
    directory or switch to a GitHub Releases provider before releasing.
- Settings → **General** → **App updates (over the air)**:
  - **Check for updates** → shows available version/notes.
  - **Download [version]** → background download with progress.
  - **Restart & install update** → `quitAndInstall`; the app shell is replaced.
  - Launch auto-check runs 4 s after start when packaged + configured; disable
    with `AURA_AUTO_UPDATE_CHECK=0`.
- **What survives an update:** the install directory is replaced, but
  `<userData>` is untouched — conversations, settings, session, notes and the
  `<userData>/models` cache stay in place. IPC/main changes still require
  publishing a new installer (there is no remote-HTML loading; CSP and preload
  isolation stay intact).

### Publishing a desktop update

1. Bump `version` in `apps/desktop/package.json` (and root `package.json` if
   desired).
2. Point `build.publish[0].url` at your HTTPS static server (or change the
   provider to `github` with `owner`/`repo`), **or** leave the build and set
   `AURA_UPDATE_URL` on clients.
3. Build the installer:

   ```bash
   npm run dist:win -w @aura/desktop      # NSIS installer + latest.yml (+ blockmap), no upload
   npm run dist:linux -w @aura/desktop    # AppImage + latest-linux.yml
   # with a configured upload provider/GH_TOKEN:
   npm run release:win -w @aura/desktop
   ```

4. For a generic feed, copy everything from `apps/desktop/release/` (installer,
   `.blockmap`, `latest.yml` / `latest-linux.yml`) to the HTTPS directory
   atomically (upload files, write `latest.yml` last).
5. Installed clients detect the new `latest.yml`, verify SHA-512, download and
   prompt to restart. Sign Windows builds with a code-signing certificate for
   production trust (not configured/tested here).

**Security/integrity:** electron-updater checks the `sha512` in `latest.yml`
and downloads from the configured feed; use HTTPS only. Auto-update is only
enabled in packaged builds; renderer CSP, preload surface, allowlists, and safe
action confirmations are unchanged.

---

## 3. Verification performed in this environment

Executed after these changes:

- `npm run typecheck` — all packages, desktop, mobile pass.
- `npm run test` — includes new `tests/model-manager.test.ts` (5 tests:
  one-time download + SHA-256 verification + cache reuse on a new manager,
  dev `.models` reuse without network, env precedence, corrupt-download cleanup
  and friendly error, cancel cleanup) plus updated model-catalog hash/byte
  assertions.
- `npm run build` — desktop renderer + main bundle (includes electron-updater)
  and mobile typecheck.
- `npm run smoke:desktop` — **11/11 checks**, including the new
  `model cache state is exposed and desktop auto-update is disabled in dev
  builds` check (`models.getState()` returns ready local files + cache directory;
  `updates.getState()` returns `enabled: false, configured: false,
  status: 'disabled'` in unpackaged dev).
- `cd apps/mobile && npx expo config --type public` — resolves without OTA env
  (no updates block) and with `EXPO_UPDATES_URL`/`EAS_PROJECT_ID` set (adds
  `updates`, `runtimeVersion: { policy: 'appVersion' }`, `extra.eas.projectId`,
  and the `expo-updates` plugin).
- `cd apps/mobile && npx expo export --platform android` — exit 0: Hermes
  bundle (~19 MB) plus `Ionicons.ttf` (390 KB) with `expo-updates` included.

### Live GitHub release — Desktop 0.2.0 (2026-12-30)

Published from commit `8311236` via `.github/workflows/release-desktop.yml` run [`52739250182`](https://github.com/bolajiev/localpilot-vision/actions/runs/52739250182) (conclusion `success`; Windows job 3m39s, Linux job 1m51s, publish 49s):

- Release: <https://github.com/bolajiev/localpilot-vision/releases/tag/desktop-v0.2.0>
- `LocalPilot-Vision-0.2.0-Setup.exe` — 282,712,140 bytes (unsigned preview)
- `LocalPilot-Vision-0.2.0-linux-x86_64.AppImage` — 351,133,658 bytes
- plus `LocalPilot-Vision-0.2.0-Setup.exe.blockmap`, `latest.yml`, `latest-linux.yml`
- Local verification: `npm run lint` pass; `npm run typecheck` pass; `npm run test` **20 files / 150 tests**; `npm run build` pass; Electron Xvfb smoke **13/13** (`evaluation/outputs/desktop-smoke.json`, zero errors, screenshots `evaluation/outputs/helper-*.png`); separate real-model main-process run preloaded once, answered through the waiting panel, persisted the session and cached the resolved backend.
- Assets and release page verified **HTTP 200**; record `evaluation/outputs/desktop-release-0.2.0.json`. Windows installer built in CI but not launched on Windows here; real Windows tray/hotkey/snip/GPU behavior still needs the user test. Desktop auto-update remains manual GitHub Releases.

### Live GitHub release — Desktop 0.1.3 (2026-12-30)

Published from commit `10f8800` via `.github/workflows/release-desktop.yml` run [`52719640648`](https://github.com/bolajiev/localpilot-vision/actions/runs/52719640648) (conclusion `success`; Windows job 3m38s, Linux job 1m40s, publish 42s):

- Release: <https://github.com/bolajiev/localpilot-vision/releases/tag/desktop-v0.1.3>
- `LocalPilot-Vision-0.1.3-Setup.exe` — 282,714,133 bytes
- `LocalPilot-Vision-0.1.3-linux-x86_64.AppImage` — 351,137,749 bytes
- plus `LocalPilot-Vision-0.1.3-Setup.exe.blockmap`, `latest.yml`, `latest-linux.yml`
- Verification: `npm run verify` 19 files / 144 tests; Electron Xvfb smoke **21/21** (`evaluation/outputs/desktop-smoke.json`) with screenshots refreshed from the supplied design.
- Record: `evaluation/outputs/desktop-release-0.1.3.json`. Windows installer was built in CI and not launched on Windows here; real GPU/latency still needs the user test.

### Live GitHub release — Desktop 0.1.2 (2026-12-30)

Published from commit `2997b4f` via `.github/workflows/release-desktop.yml` run [`52689528785`](https://github.com/bolajiev/localpilot-vision/actions/runs/52689528785) (conclusion `success`; Windows job 4m01s, Linux job 1m36s, release publish 30s):

- Release: <https://github.com/bolajiev/localpilot-vision/releases/tag/desktop-v0.1.2>
- `LocalPilot-Vision-0.1.2-Setup.exe` — 282,711,105 bytes (282.7 MB), unsigned
- `LocalPilot-Vision-0.1.2-linux-x86_64.AppImage` — 351,133,659 bytes (351.1 MB)
- plus `LocalPilot-Vision-0.1.2-Setup.exe.blockmap`, `latest.yml`, `latest-linux.yml`
- Local verification: `npm run verify` 19 files / 144 tests; Electron Xvfb smoke **22/22** (`evaluation/outputs/desktop-smoke.json`); Home dark screenshots recaptured (`evaluation/outputs/desktop-{control,intake,preview,history,history-empty,result,activity,settings,night,popup,orb}.png`).
- Benchmark (`evaluation/outputs/desktop-speed-benchmark.json`): old desktop config exceeded the 600 s timeout on case A; new config **34.99 s** total / **14.90 s** first token / 172 prompt / 34 generated tokens on the CPU-only host (GPU requested, CPU fallback) — **≥17.1× faster**. Mobile benchmark remains `evaluation/outputs/mobile-speed-benchmark.json` (247.3 s → 23.6 s, 10.48×).
- Record: `evaluation/outputs/desktop-release-0.1.2.json`. Windows installer was built in CI but not launched on a Windows host here; GPU acceleration/latency on real hardware still needs the user test. Desktop auto-update feed is still manual GitHub Releases.

### Live EAS cloud results — chat keyboard + photo-source fixes OTA (2026-12-30)

Published from source commit `20c9ccd` (message “Fix keyboard covering chat input and add camera/library chooser”), branch `preview`, platform Android, via `scripts/publish-ota.mjs`:

- runtime `0.1.0`: update `01a2c45f-a097-7a15-9db9-47b47a88ed52`, group `fb2ee67b-cd8a-4a2c-9a05-af5bd35db2b7`
- runtime `0.2.0`: update `01a2c463-e9d7-710e-9400-a4991f732c26`, group `6ac7c0b1-8bf2-4ebb-83d6-607e505ca18d`
- runtime `0.3.0`: update `01a2c468-5452-79c0-82e9-aca5dc5afe1d`, group `19abf478-bf0a-4a1b-94c2-51922b0d23a8`
- runtime `0.4.0`: update `01a2c46c-9246-7227-9b27-17c958ec5373`, group `8dc38592-a646-42ee-aded-2d13db31be6f`

Bundle `_expo/static/js/android/index-689efc8d7a5166a62a331cba6d800c0e.hbc` (1,160 modules, 19 MB; launch asset key `af182a062d399fc2b14cd15b47e427fd`) with 9 font assets (Bricolage Grotesque 500–800, Instrument Sans 400–700, Ionicons). Manifest checks: direct update URLs and the preview-channel endpoint returned **HTTP 200** for all four runtimes with matching `expo-update-id` headers, `branchName: preview`, 9 font assets and `LocalPilot Vision`. Record: `evaluation/outputs/mobile-ota-keyboard-fix.json`. Changes: Android 15+ edge-to-edge IME inset lifts the Chat composer above the keyboard (and the Devices form too); opening the keyboard scrolls Chat to the newest message; the Chat **+** button now opens an **Add a photo** sheet with **Take photo** (camera) and **Choose from library** (upload) instead of jumping straight to the library. Real-phone keyboard lift and camera/library launch remain for the user's phone test.

### Live EAS cloud results — mobile scan-flow + speed fixes OTA (2026-12-29)

Published from source commit `40e41ec` (message “Faster local scans, fresh-session fix, image preview, no Edit button”), branch `preview`, platform Android, via `scripts/publish-ota.mjs`:

- runtime `0.1.0`: update `01a2c3c0-5d93-7555-885b-a4ce002ec10d`, group `fb04cbb5-c276-4873-bf62-6fa095e17059`
- runtime `0.2.0`: update `01a2c3c4-9090-7d24-a78e-6adc66c59b25`, group `57c0e7b1-aeef-46c5-8c98-72c759869532`
- runtime `0.3.0`: update `01a2c3c9-3843-758e-a321-c31215f7468c`, group `92cf2f82-3bb4-4ffe-9925-ccbb3892fd1f`
- runtime `0.4.0`: update `01a2c3cd-db7d-72ca-aac2-555ddeef2a8e`, group `7352ab1e-8665-48ab-9621-896152657d27`

Bundle `_expo/static/js/android/index-22f60b15de708246f14e87f298c343df.hbc` (1,159 modules, 19 MB; launch asset key `8a0b3eb09040ff3c94db1e29f104cf69`) with 9 font assets (Bricolage Grotesque 500–800, Instrument Sans 400–700, Ionicons). Manifest checks: direct update URLs and the preview-channel endpoint returned **HTTP 200** for all four runtimes with matching `expo-update-id` headers, `branchName: preview`, 9 font assets and `LocalPilot Vision`. Record: `evaluation/outputs/mobile-ota-speed-fix.json`. CPU-only benchmark: case A run **247.3 s → 23.6 s** (10.5×), first token **92.3 s → 13.6 s** (6.8×); record `evaluation/outputs/mobile-speed-benchmark.json`. On-device GPU/phone latency remains for the user's phone test.

### Live EAS cloud results — LocalPilot Vision Home dark UI OTA (2026-12-29)

Approved by the user (“Ok start making changes in app use OTA as we agreed 👍”); desktop was untouched and no APK was rebuilt. Published from source commit `e429f46` (`LocalPilot Vision Home — dark Photo scanner, Chat, History, Settings`), branch `preview`, platform Android via `scripts/publish-ota.mjs`:

- runtime `0.1.0`: update `01a2c338-5eda-73bd-a662-35c0cdd33b13`, group `6cb494e4-3290-4a96-ad24-a07c7d338103`
- runtime `0.2.0`: update `01a2c33d-0380-7d07-b8db-3612df7bfacc`, group `e67b8b16-3f30-4fc4-9aa2-4418cf638633`
- runtime `0.3.0`: update `01a2c342-3a75-7121-b031-dba28568d129`, group `b08855fa-eb89-4965-b5fc-9c11a080c86b`
- runtime `0.4.0`: update `01a2c346-0e26-7f32-8100-31312c8d38c0`, group `c8759e2c-5f58-416a-b316-d7923f7caf3f`

All four ran the same 1,159-module bundle (`_expo/static/js/android/index-753ce7e68993bc09a83c722d27d5c302.hbc`, 18 MB; launch asset key `43481583deb4e43af549734f03389898`) with 9 font assets (Bricolage Grotesque 500–800, Instrument Sans 400–700, Ionicons). Manifest checks: direct update URLs `https://u.expo.dev/update/<id>` and the preview-channel endpoint `https://u.expo.dev/0a872acd-9d05-4718-96ed-36bc68568912` (with `expo-platform: android`, `expo-runtime-version`, `expo-channel-name: preview`) returned **HTTP 200** for all four runtimes with matching `expo-update-id` headers, `branchName: preview`, 9 font assets and app name `LocalPilot Vision`. Record: `evaluation/outputs/mobile-ota-dark-home.json`. On-device fetch/open remains for the user's phone test; the native overlay and app icon are not part of this JS OTA.

### Live EAS cloud results — Daylights Optics OTA (2026-12-28)

Approved by the user (“OTA android let me test that one now we do PC later”); no PC release was touched and no APK was rebuilt. Published from source commit `344a289` plus the `--environment` support in `scripts/publish-ota.mjs`, branch `preview`, Android, message “Daylights Optics — viewfinder, observation sheets, contact sheet, bundled fonts”:

- runtime `0.1.0`: update `01a2bc28-baa3-782b-a01a-d293be6b1e17`, group `9dc54020-ef31-4364-b818-2afa6b0a2f3c`
- runtime `0.2.0`: update `01a2bc2f-4b03-7700-8673-c8f152b58ef3`, group `f451a4a2-39a6-4347-a892-ef38a493f7d4`
- runtime `0.3.0`: update `01a2bc35-84b6-7ad2-b36a-d86802ecbe8c`, group `68c6f3c1-546e-4fbe-b871-c435a26b5082`
- runtime `0.4.0`: update `01a2bc3b-0f13-7027-9512-05b80390c9f7`, group `8de7911f-e4ec-4e38-94a5-72a36284b3b8`

Bundle `_expo/static/js/android/index-0d0cee97e393a62c08af0e4c2ba049ca.hbc` (1,159 modules) with 9 Android font assets (Bricolage Grotesque 500–800, Instrument Sans 400–700, Ionicons). Manifest checks: direct update URLs and preview-channel endpoint `https://u.expo.dev/0a872acd-9d05-4718-96ed-36bc68568912` returned HTTP 200 for all four runtimes, headers matched, multipart manifests reported the right `runtimeVersion`, `branchName: preview`, 9 `font/ttf` assets and `LocalPilot Vision`. Record: `evaluation/outputs/mobile-ota-daylights.json`. On-device fetch/open remains for the user's phone test; kotlin overlay/icon changes are not part of this JS OTA.

### Live EAS cloud results (2026-12-20 — current release 0.4.0 on-screen result sheet)

Using the supplied Expo token (`lintonsui`, never committed):

- **Motion + History-data cleanup OTA published (no APK rebuild)** — commit
  `0a83061` (`Smooth mobile transitions and History data cleanup`), branch
  `preview`, platform Android, via `scripts/publish-ota.mjs` (exit 0):
  - runtime `0.1.0`: Android update `01a298a2-2d66-7d60-a328-abd865051dc8`,
    group `e8eec54c-6918-483a-9a53-833ea112b8be`, manifest
    <https://u.expo.dev/update/01a298a2-2d66-7d60-a328-abd865051dc8>.
  - runtime `0.2.0`: Android update `01a298a4-9dec-75c8-ac96-191fd559c871`,
    group `9072ec7e-3715-41cd-ab38-d73461120d8c`, manifest
    <https://u.expo.dev/update/01a298a4-9dec-75c8-ac96-191fd559c871>.
  - runtime `0.3.0`: Android update `01a298a7-0b20-7fe5-b03a-b71cc2117929`,
    group `07ecfc97-81e0-4e06-a3f7-b33412ce9e55`, manifest
    <https://u.expo.dev/update/01a298a7-0b20-7fe5-b03a-b71cc2117929>.
  - runtime `0.4.0`: Android update `01a298a9-744f-7b20-808d-46fda82bc92d`,
    group `d3f5abbc-413e-4933-b682-991a552ec936`, manifest
    <https://u.expo.dev/update/01a298a9-744f-7b20-808d-46fda82bc92d>.
  - Manifest lookup returned HTTP 200 with matching `expo-update-id` for all
    four runtimes; all report app name `LocalPilot Vision`, branch `preview`.
    JS-only release — no new APK/EAS Build was run. Includes spring press
    feedback, smooth tab/session screen transitions, reduced-motion support,
    no blank capture screen on camera/library cancel, and pruning of empty
    cancelled-capture records from local storage/History.
- **Preview APK 0.4.0 (Screen orb on-screen result sheet + mobile UI pass)
  FINISHED** — build `dd11df86-81b2-40df-aebd-b1aac77121b3`, versionName `0.4.0`,
  versionCode `4`, runtime `0.4.0`, profile `preview`, started
  `2026-12-20T17:21:18Z`, build duration 526,226 ms (8 m 46 s), finished
  `2026-12-20T17:30:13Z`; fingerprint `01a29478-dd6b-7b0c-8128-973c84e83d04` /
  `1eeaea301ce577cc065b8ed5416fc5ca79127065`. Git commit
  `514091fa6f115cfad3cf4b3f97cc3b9a96d98c3e`.
  - Artifact: `artifacts/aura-preview-0.4.0.apk` (gitignored), 208 MB
    (217,205,280 bytes), SHA-256
    `1a9870bbd6d3f59b43ad5edafb4e83e94497e1afb307c877a3b0524c7124927a`;
    EAS artifact
    <https://expo.dev/artifacts/eas/4n193GdEM4rKp8b_vUDo_CltdL5FQrg1j_-rQgVYJ7w.apk>;
    build page
    <https://expo.dev/accounts/lintonsui/projects/aura/builds/dd11df86-81b2-40df-aebd-b1aac77121b3>.
  - APK manifest inspected locally with `aapt2 dump badging` / `xmltree`:
    package `io.aura.visualassistant`, versionName `0.4.0`, versionCode `4`,
    targetSdk 36, label `LocalPilot Vision`; permissions include
    `SYSTEM_ALERT_WINDOW`, `FOREGROUND_SERVICE`,
    `FOREGROUND_SERVICE_MEDIA_PROJECTION`, `POST_NOTIFICATIONS`;
    `io.aura.visualassistant.screenorb.AuraScreenOrbService` declared with
    `android:foregroundServiceType=0x20` (`mediaProjection`); non-exported
    `ScreenOrbActionReceiver` present. On-device install/popup/drag/background
    inference remains pending hardware (no device attached).
- **Quadruple-runtime on-screen result sheet OTA published** — commit `d1333b4`
  (`Screen orb on-screen answer sheet and cardless mobile UI`), branch
  `preview`, platform Android, via `scripts/publish-ota.mjs` (exit 0):
  - runtime `0.1.0`: Android update `01a29486-164a-7e8b-a4fc-e9b8d6271eb8`,
    group `b03f2487-1fdd-493c-8a76-334c9ad20cc1`, manifest
    <https://u.expo.dev/update/01a29486-164a-7e8b-a4fc-e9b8d6271eb8>.
  - runtime `0.2.0`: Android update `01a29488-4cde-7d7a-986b-74e6ee39a701`,
    group `53b47ca9-244a-4dcd-bba5-ac0b6c950d94`, manifest
    <https://u.expo.dev/update/01a29488-4cde-7d7a-986b-74e6ee39a701>.
  - runtime `0.3.0`: Android update `01a2948a-731e-744b-a644-41afbd24b03c`,
    group `7f2c31b9-eb94-4a96-8d14-3c45140d87ac`, manifest
    <https://u.expo.dev/update/01a2948a-731e-744b-a644-41afbd24b03c>.
  - runtime `0.4.0`: Android update `01a2948c-e54a-7156-8c76-0b26f0085a10`,
    group `608bfb5b-5d09-4a97-9b64-494bab21e221`, manifest
    <https://u.expo.dev/update/01a2948c-e54a-7156-8c76-0b26f0085a10>.
  - Manifest lookup returned HTTP 200 with matching `expo-update-id` for all
    four runtimes; all report app name `LocalPilot Vision`, branch `preview`.
    On-device reload remains pending a physical phone.
- **Preview APK 0.3.0 (Android Screen orb) FINISHED** — build
  `6feebb7d-159a-4497-a510-65c8468cffde`, versionName `0.3.0`, versionCode `3`,
  runtime `0.3.0`, profile `preview`, started `2026-12-20T15:25:30Z`, build
  duration 552,038 ms (9 m 12 s), finished `2026-12-20T15:34:49Z`; fingerprint
  `01a2940e-d846-7566-a395-d416529aa731` / `1bbae0726bd9be4957d9042196209be8f85f7fb0`.
  Git commit `25a4c3e02bcdb7167ce81ffe0bc2fdbcea3d61d1`.
  - Artifact: `artifacts/aura-preview-0.3.0.apk` (gitignored), 208 MB
    (217,186,296 bytes), SHA-256
    `56a31f900ada1d08b57a7a5a24a09b00ebe1cf85d6eb557f3744efc209119619`;
    EAS artifact
    <https://expo.dev/artifacts/eas/MaorNd2jMS2VPGFwzSltuIukW_kwaNNhDm96H1prKg0.apk>;
    build page
    <https://expo.dev/accounts/lintonsui/projects/aura/builds/6feebb7d-159a-4497-a510-65c8468cffde>.
  - APK manifest inspected locally with `aapt2 dump badging` / `xmltree`:
    package `io.aura.visualassistant`, versionName `0.3.0`, versionCode `3`,
    label `LocalPilot Vision`; permissions include `SYSTEM_ALERT_WINDOW`,
    `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_MEDIA_PROJECTION`,
    `POST_NOTIFICATIONS`; `io.aura.visualassistant.screenorb.AuraScreenOrbService`
    declared with `android:foregroundServiceType=0x20` (`mediaProjection`);
    non-exported `ScreenOrbActionReceiver` present. Installing/granting
    permissions/tapping the orb on a physical phone remains pending hardware
    (no device attached).
- **Triple-runtime Screen orb OTA published** — commit `e150b0a` (`Android
  Screen orb with floating screen capture`), branch `preview`, platform
  Android, via `scripts/publish-ota.mjs` (exit 0):
  - runtime `0.1.0`: Android update `01a2941a-619b-703d-b594-2adea562e6f0`,
    group `83093132-e972-4daa-bfa8-b012099c51dd`, manifest
    <https://u.expo.dev/update/01a2941a-619b-703d-b594-2adea562e6f0>.
  - runtime `0.2.0`: Android update `01a2941c-6798-713d-8985-ed45abd64bdb`,
    group `6f6fa530-7695-497b-8bac-bb688d3dca17`, manifest
    <https://u.expo.dev/update/01a2941c-6798-713d-8985-ed45abd64bdb>.
  - runtime `0.3.0`: Android update `01a2941e-93b1-7e3a-8c37-95c657ce01d6`,
    group `bed6941f-a2ba-4e92-ac5b-7f6e2c38cc02`, manifest
    <https://u.expo.dev/update/01a2941e-93b1-7e3a-8c37-95c657ce01d6>.
  - Manifest lookup returned HTTP 200 with matching `expo-update-id` for all
    three runtimes; all report app name `LocalPilot Vision`, branch `preview`.
    No new npm dependency was needed for the OTA bundle; the 0.3.0 APK enables
    the orb and older runtimes run the same UI with an unavailable notice.
    On-device reload remains pending a physical phone.

### Earlier EAS cloud results (0.2.0 and 0.1.0 UI releases)

Using the supplied Expo token (`lintonsui`, never committed):

- **Preview APK 0.2.0 (UI redesign) FINISHED** — build
  `b2790e80-27b4-44f8-9bfd-e055262d4206`, versionCode 2, finished
  `2026-12-20T08:37:54Z` from commit `261ee67`. APK: **208 MB**, 634 entries,
  SHA-256 `c3de45c53d5ce6742be462749848e522e19b1d87e43bec3d474834f703f5cf8e`,
  saved at `artifacts/aura-preview-0.2.0.apk` (gitignored) and on
  <https://expo.dev/accounts/lintonsui/projects/aura/builds/b2790e80-27b4-44f8-9bfd-e055262d4206>.
  Contains `lib/arm64-v8a/libreact_codegen_safeareacontext.so`,
  `SafeAreaProviderManager`/`SafeAreaContextModule`, QVAC/Bare native libs and
  `Ionicons.ttf`. Built with the two new native UI dependencies
  (`@expo/vector-icons`, `react-native-safe-area-context`); version was bumped
  to 0.2.0 so the new binary has its own `runtimeVersion 0.2.0`.
- **First 0.2.0-only EAS Update published** — `--branch preview --platform
  android --message "AURA 0.2.0 mobile UI redesign"`: Android update
  `01a2929c-d2a0-7b5b-8711-e4e50ef38090`, group
  `20bce23d-e602-4cfb-a170-fa17e64e30c6`, runtimeVersion `0.2.0`, commit
  `261ee67` (superseded by the dual-runtime publish below).
- **OTA-safe redesign published to both runtime `0.1.0` and `0.2.0`**
  (commit `5d639cf`, 2026-12-20): added `safe-area.tsx` optional native adapter
  and ran `node scripts/publish-ota.mjs --branch preview --platform android
  --message "AURA 0.2.0 UI redesign (OTA-safe safe areas)"`:
  - runtime `0.1.0` (existing preview APK): Android update
    `01a292d9-426e-7ecb-aa3b-add99a6d9788`, group
    `ba830890-4eef-46cc-8b50-ba3d0b28a910`, manifest
    <https://u.expo.dev/update/01a292d9-426e-7ecb-aa3b-add99a6d9788>.
  - runtime `0.2.0` (0.2.0 preview APK): Android update
    `01a292db-5b49-7843-9eed-7638d026c6fe`, group
    `4372acdc-d2fd-494b-9929-3ca812a9cef4`, manifest
    <https://u.expo.dev/update/01a292db-5b49-7843-9eed-7638d026c6fe>.
  - Both EAS Update publishes exited 0 and shipped the same Android bundle
    hash (Hermes bundle ~18 MB + Ionicons.ttf). A simulated client request to
    `https://u.expo.dev/0a872acd-9d05-4718-96ed-36bc68568912` with
    `expo-platform: android`, `expo-channel-name: preview`, protocol version 1
    and `expo-runtime-version: 0.1.0` / `0.2.0` returned HTTP 200 with
    `expo-update-id` equal to the matching update above on both runtimes.
  - Not verified: installing the APK and watching it download/reload the update
    on a physical device (no device attached).
- **Everyday-user chat simplification + faster answers published over OTA**
  (commit `caa3723`, 2026-12-20; `node scripts/publish-ota.mjs --branch preview
  --platform android --message "Simple chat and faster on-device answers"`):
  - runtime `0.1.0` (existing preview APK): Android update
    `01a29328-86aa-7584-bc59-3aa2b1ccd933`, group
    `7a2069e3-2b08-4f93-8467-6d7594ec889c`, manifest
    <https://u.expo.dev/update/01a29328-86aa-7584-bc59-3aa2b1ccd933>.
  - runtime `0.2.0` (0.2.0 preview APK): Android update
    `01a2932a-909c-71b8-a212-8d7041488ea5`, group
    `38461f7d-090d-4beb-a1e5-e10783ec2a3e`, manifest
    <https://u.expo.dev/update/01a2932a-909c-71b8-a212-8d7041488ea5>.
  - Both publishes exited 0, and the Expo Updates manifest endpoint returned
    HTTP 200 with the matching `expo-update-id` for runtime `0.1.0` and
    `0.2.0` on channel `preview`. On-device download/reload remains unverified
    (no device attached). This update also cuts mobile vision tokens 1024→512,
    max output tokens 640→160, follow-up history 10 msgs/5000 chars→2/1200
    (zero history for a new photo), and adds a <60-word answer instruction.
- **LocalPilot Vision companion branding + integrated bottom navigation
  published** (commit `89e2a10`, 2026-12-20; same dual-runtime publisher):
  - runtime `0.1.0`: Android update `01a29387-225c-7bcd-97d3-08f7e653c9a6`,
    group `8de085a7-0159-4985-afd2-942b3782a59f`, manifest
    <https://u.expo.dev/update/01a29387-225c-7bcd-97d3-08f7e653c9a6>.
  - runtime `0.2.0`: Android update `01a29389-4129-7a5e-867d-dec5fd58de78`,
    group `b1b459de-115a-45e3-9b3e-27934d96e205`, manifest
    <https://u.expo.dev/update/01a29389-4129-7a5e-867d-dec5fd58de78>.
  - Manifest lookup returned HTTP 200 for both runtimes with the matching
    `expo-update-id`; both manifests report app name `LocalPilot Vision`,
    channel branch `preview`. On-device download/reload remains pending
    hardware.
- **Capture-first mobile companion redesign published** (commit `3af7084`,
  2026-12-20; dual-runtime publisher):
  - runtime `0.1.0`: Android update `01a293b5-cc68-73d7-b2cd-cd04c0b2df22`,
    group `fd71b3b4-f695-4beb-8842-bae278e9f1a8`, manifest
    <https://u.expo.dev/update/01a293b5-cc68-73d7-b2cd-cd04c0b2df22>.
  - runtime `0.2.0`: Android update `01a293b7-e1e1-771c-a417-ac5cc0bbfb76`,
    group `eb7aa80a-42dd-475b-bcd0-ed18447f8ddf`, manifest
    <https://u.expo.dev/update/01a293b7-e1e1-771c-a417-ac5cc0bbfb76>.
  - Manifest lookup returned HTTP 200 with matching `expo-update-id` for both
    runtimes; both manifests report app name `LocalPilot Vision` and branch
    `preview`. No native dependency changed, so existing preview APKs receive
    the Assistant / History / Settings companion via OTA. On-device reload
    remains pending a physical phone.

### Earlier EAS cloud results (2026-12-19 — 0.1.0)

Using the provided Expo token (account `lintonsui`, never written to the repo):

- Linked project: **`@lintonsui/aura`** (`0a872acd-9d05-4718-96ed-36bc68568912`).
- EAS created the remote Android keystore and the `preview` update channel/branch.
- **Preview APK build succeeded** (build `5dda86e8-5767-4b5a-adda-963fc6d90926`,
  finished `2026-12-19T20:54:22Z`; earlier attempts surfaced and fixed three real
  build requirements documented below).
  - Artifact: 207 MB APK, SHA-256
    `9c51c39103af8d1b695701ea2123f17e8f577cc010973483d8e159172ff146bd`,
    saved locally at `artifacts/aura-preview-0.1.0.apk` (gitignored; also at
    <https://expo.dev/accounts/lintonsui/projects/aura/builds/5dda86e8-5767-4b5a-adda-963fc6d90926>).
  - Contains 632 entries / arm64-v8a native libs including `libbare-kit.so` and
    QVAC/Bare addons; EAS ran prebuild, QVAC tree-shaken worker bundling,
    Metro bundling (1106 modules), Gradle `assembleRelease` (R8/lint) and
    upload.
- **Fixes required to make the Android build succeed** (all committed):
  1. `apps/mobile/qvac.config.json` lists only
     `@qvac/sdk/llamacpp-completion/plugin` (and `includeAudioDecoder: false`)
     so QVAC generates a tree-shaken worker instead of bundling every plugin;
     plus exact-pinned host packages `@qvac/fabric-android-arm64: 0.38.0` and
     `@qvac/fabric-ios: 0.38.0` (the missing platform packages reported by the
     first failed prebuild).
  2. `apps/mobile/plugins/withBareKitCompileSdk.js` (Expo config plugin) raises
     `react-native-bare-kit@0.17.1`'s hardcoded `compileSdk 34` to `37`, because
     AGP 9 + its AndroidX/fbjni dependencies require compileSdk ≥ 36 and Expo
     SDK 58 compiles the app with SDK 37.
  3. Aligned React Native to Expo SDK 58's expected **0.88.2** (and React
     `19.3.0`). The earlier `0.89.1` template referenced the removed
     `DefaultNewArchitectureEntryPoint.fabricEnabled`.
- **EAS Update published successfully** (`eas update --branch preview
  --message "AURA preview OTA update (first publish)" --non-interactive --json`,
  exit 0): Android update `01a2901c-caaa-7e3d-9c91-01e3b1070fc2`, iOS update
  `01a2901c-caaa-7e75-9572-7201a367c433`, group
  `bab3fc80-814d-4797-8a1b-3213ee7712fc`, branch `preview`, runtimeVersion
  `0.1.0`, manifest
  <https://u.expo.dev/update/01a2901c-caaa-7e3d-9c91-01e3b1070fc2>. It bundled
  both iOS (79.8 s) and Android because no `--platform` flag was passed; the
  npm scripts now use `--platform android` for faster Android-only updates.
  Receiving/reloading this update on a device was not verified (no device).

**Not executed here:** installing/launching the APK on a physical Android
device, on-device QVAC inference/cache checks, live `electron-updater`
download/install from a hosted feed, and Windows installer build. See
`docs/TEST_PROTOCOL.md` §7 for the manual protocol; test on real devices before
relying on those claims.
