# Builds, Over-the-Air Updates and Model Cache

This document explains how to build AURA with Expo, ship updates without a full
rebuild, and avoid re-downloading VisionPsy2 model files on every update — for
both the Android app and the desktop app.

## TL;DR

| Question | Answer |
| --- | --- |
| Can we build the Android app with Expo? | Yes — EAS Build profiles are configured in `apps/mobile/eas.json` (`preview` APK, `production` AAB). A local Android JS export already succeeds here. |
| Can mobile updates ship without rebuilding? | Yes, for JS/UI/copy/prompt changes via **EAS Update** (`expo-updates` + `app.config.js`). Settings → **App updates (over the air)** checks/downloads/reloads. Native changes require a new build with a higher app version. |
| Does mobile re-download the model on updates? | No for Android app updates/OTA JS updates: QVAC stores its `.qvac` cache under `Paths.document` (persistent app documents) and OTA replaces only the JS bundle. Uninstalling or clearing app data removes it. |
| Can PC updates arrive without manual reinstall? | Yes in packaged builds via **electron-updater**: Settings → **App updates (over the air)** check → download → restart & install; optional silent check on launch. This is the desktop equivalent of OTA (the app shell is a signed installer update, not remote HTML). |
| Does PC re-download the model on updates? | No. Models are no longer bundled in the installer (`extraResources` removed). They download once into `<userData>/models` (verified SHA-256) and app updates replace only the install directory, leaving userData intact. |
| What is unverified here? | EAS cloud build/OTA publication, real Windows/Linux packaged auto-update from a live feed, and physical-device model-cache checks (no Expo account, code-signing certs, release server, or Android/Windows hardware in this environment). |

---

## 1. Mobile: Expo builds + OTA updates

### Configuration in this repo

- `apps/mobile/eas.json`:
  - `preview`: internal distribution APK, channel `preview`.
  - `production`: Android App Bundle, channel `production`, `autoIncrement` version.
- `apps/mobile/app.config.js` extends `app.json`:
  - When `EXPO_UPDATES_URL` is set, adds `updates` (`url`, `enabled: true`,
    `checkAutomatically: 'ON_LOAD'`, `fallbackToCacheTimeout: 0`),
    `runtimeVersion: { policy: 'appVersion' }`, and the `expo-updates` plugin.
  - When `EAS_PROJECT_ID` is set, adds `extra.eas.projectId`.
  - Without these env vars the app builds/runs locally with OTA disabled
    (`Updates.isEnabled === false`), so dev/export flows keep working.
- `expo-updates@~58.0.24` is a dependency.
- `apps/mobile/src/services/updates.ts` wraps `checkForUpdateAsync`,
  `fetchUpdateAsync`, `reloadAsync`, and status metadata.
- Settings → **App updates (over the air)** shows channel/runtime/update id, a
  **Check for updates** button, and **Reload to apply update** after download.
  A reload is never automatic while an analysis is in progress.

### First-time setup (needs your Expo account)

```bash
cd apps/mobile
npx eas-cli@latest login
npx eas-cli@latest init          # creates/links the Expo project; copy its project ID
export EAS_PROJECT_ID=<your-eas-project-id>
export EXPO_UPDATES_URL=https://u.expo.dev/<your-eas-project-id>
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

```bash
cd apps/mobile
# same EAS project env as the build; branch must match the build channel
export EXPO_UPDATES_URL=https://u.expo.dev/<your-eas-project-id>
export EAS_PROJECT_ID=<your-eas-project-id>
npx eas-cli@latest update --branch preview --message "Polish settings copy"
# production builds use:
npx eas-cli@latest update --branch production --message "Fix blurry-label prompt"
```

Installed preview/production builds pick up the update on next launch
(`ON_LOAD`) or when the user taps **Check for updates** in Settings.

**What OTA can and cannot change**

- **Can:** React/TypeScript UI, styling, copy, prompts, sync logic, schema
  handling — anything in the JS bundle within the same `runtimeVersion`
  (`appVersion` policy).
- **Cannot:** native code/dependencies, permissions, config plugins, Expo SDK
  upgrades, QVAC native worker changes, the app's version code. For those,
  bump `version`/`android.versionCode` in `app.json`, build a new binary, and
  publish future OTA updates to that new channel/runtime.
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
- `cd apps/mobile && npx expo export --platform android` — exit 0, 1090 modules,
  5.2 MB bundle with `expo-updates` included.

**Not executed here:** `eas build`, `eas update`, live `electron-updater`
download/install from a hosted feed, Windows installer build, on-device QVAC
cache persistence check. See `docs/TEST_PROTOCOL.md` §7 for the manual
protocol; test on real devices before relying on the claims above.
