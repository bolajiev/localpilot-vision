# LocalPilot Vision — Screen Orb (floating bubble + screen capture)

The Screen Orb is a real Android floating button built in the style of a
monochrome Shazam button: a small draggable black orb with a white scan ring.
Tap it while using any other app and LocalPilot Vision captures that screen,
opens a fresh **Screen scan** session and explains it locally with VisionPsy2.
Follow-up questions use the same **Follow up on this image** sheet as other
captures.

Example: tap the orb over a settings page, a website or a document and the
app opens with the screenshot already attached and the default question
`What does this screen show? Explain anything that looks wrong.` running
on-device. You can then ask a specific question from the follow-up sheet.

## 1. What was built

### Native Android layer (`apps/mobile/modules/aura-screen-orb`)

A local Expo module (autolinked from `apps/mobile/modules/`; no new npm native
dependency) provides:

- **`AuraScreenOrbModule`** — JS bridge:
  - `getStatusAsync()` → overlay permission, orb active, projection active
  - `openOverlaySettingsAsync()` → system **Display over other apps** screen
  - `requestEnableAsync()` → requests notification permission on Android 13+
    (optional), then launches Android's `MediaProjection` consent dialog; on
    approval starts the foreground service and resolves when it is ready
  - `disableAsync()` → stops the service and removes the orb
  - `consumePendingScanAsync()` → returns and clears one pending screenshot
    URI/size/dimensions (cache path validated under `cache/aura/screen-orb`)
  - emits `onScreenOrbStateChanged` and `onScreenScanReady`; `OnNewIntent`
    forwards scan launches, and activity foreground/background events keep the
    orb hidden while LocalPilot Vision itself is open.
- **`AuraScreenOrbService`** — foreground service with
  `android:foregroundServiceType="mediaProjection"`:
  - starts foreground with
    `ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION` **before**
    `getMediaProjection(...)`;
  - registers `MediaProjection.Callback` before `createVirtualDisplay(...)`;
  - keeps one `VirtualDisplay` + `ImageReader` session, resizing the reader
    with `setSurface` on orientation changes on Android 11+;
  - a persistent low-importance notification (`Screen orb is on`) with a
    **Turn off** broadcast action (`ScreenOrbActionReceiver`);
  - stops itself if the system ends projection or overlay permission is
    revoked, removing the orb and foreground notification.
- **`OrbOverlayView`** — custom canvas-drawn 64 dp touch target with a
  black-lens radial gradient, monochrome outer ring, open white scan arc,
  centre dot and scanning animation; tap to scan, drag to move with position
  saved in SharedPreferences; accessible content description
  `Scan this screen with LocalPilot Vision`.
- **`ScreenOrbRuntime`** — process-local state/listener bridge between the
  module, service, Activity lifecycle and JS.

Manifest additions (merged from the module's manifest):
`SYSTEM_ALERT_WINDOW`, `FOREGROUND_SERVICE`,
`FOREGROUND_SERVICE_MEDIA_PROJECTION`, `POST_NOTIFICATIONS`, the
`AuraScreenOrbService` service with `foregroundServiceType="mediaProjection"`,
and the non-exported `ScreenOrbActionReceiver`. No new npm package or third-party
native SDK was added.

### Capture and launch flow

1. User opens **Assistant → Screen orb** (or **Settings → Screen orb**) and taps
   through the real system steps in `ScreenOrbSheet`:
   **Allow display** (opens Android's Display-over-other-apps screen for this
   app) → return → **Turn on orb** → Android notification permission (if
   needed) → Android screen-capture consent → **orb is on**.
2. When LocalPilot Vision goes to the background, the service adds the overlay
   orb (hidden while LocalPilot Vision is foreground so it never covers its own
   UI).
3. On tap, the service marks scanning, **removes the orb window first**, waits
   `170 ms` for a compositor frame without the orb, waits for an `ImageReader`
   frame newer than the hide timestamp (1.5 s timeout fallback), converts the
   RGBA frame to a Bitmap (row-stride padding cropped), saves a JPEG quality 90
   under `cache/aura/screen-orb/`, writes the pending marker to
   SharedPreferences, emits `onScreenScanReady` and launches the singleTask
   `MainActivity` with `ACTION_SCREEN_SCAN`.
4. JS (`useScreenOrb` + `App.tsx`) consumes the pending scan once the local
   store and app are active, calls `aura.startScreenScan(scan)`, and opens the
   new session. `startScreenScan` creates a `work` (`Screen`) preset session
   titled `Screen scan`, attaches the screenshot as a normal pending image and
   immediately runs the existing local vision pipeline. A send-in-flight guard
   prevents a second send racing the first persist.
5. The result is a normal structured **Instruction → Result** session with
   Copy / Share / Edit / original, retry/stop, sync/handoff and follow-up sheet.
   The screenshot is stored in the app's private attachments directory like any
   chosen image; nothing is uploaded unless the existing explicit share/handoff
   flow is used.

### JS/UI (`apps/mobile/src`)

- `services/screen-orb.ts` loads the native module optionally **only on
  Android** via `requireOptionalNativeModule('AuraScreenOrb')`, so JS bundles
  can still ship to older runtimes (`0.1.0`, `0.2.0`) where the orb is absent;
  all helpers degrade to `supported: false` / no pending scan.
- `hooks/useScreenOrb.ts` tracks status, busy actions, errors, app resume and
  native events; returning from system settings/screen moves updates status
  automatically.
- `components/ScreenOrbSheet.tsx` is the single bottom sheet for setup/on/off:
  - **Allow display** footer action when overlay permission is missing;
  - **Turn on orb** when display permission is allowed but orb is off;
  - **Done / Turn off** when active;
  - honest **Not available in this build** banner on unsupported platforms /
    older binaries;
  - plain-language permission checklist and privacy note
    (“Only the moment you tap is captured. The image stays on this phone…”).
- `AssistantScreen` adds a **Screen orb** card between the capture panel and
  Desktop link, with `Set up` / `Turn on` / `On` label and live status copy.
- `SettingsScreen` adds a **Screen orb** section with `OFF` / `ON` badge and
  current copy.
- `App.tsx` wires `useScreenOrb`, the sheet, and one-time pending-scan
  consumption into a fresh `Screen scan` session.
- Version bumped to `0.3.0` / Android `versionCode 3`; `otaRuntimes` lists
  `["0.1.0", "0.2.0", "0.3.0"]`.

## 2. Permissions and privacy

| Step | System UI | Why |
| --- | --- | --- |
| Display over other apps | Android `ACTION_MANAGE_OVERLAY_PERMISSION` | Allows only the orb overlay window to float above other apps |
| Notifications (Android 13+) | Runtime permission request when turning on | Shows the required foreground-service notification with **Turn off**; denying it does not block orb use |
| Screen capture | `MediaProjectionManager.createScreenCaptureIntent()` | Required by Android for screen capture; the system shows its own consent/indicator |

- The orb does **not** capture continuously. The `VirtualDisplay` session is
  kept alive after the one consent so a tap is instant, but a screenshot is
  only read when the user taps the orb. The notification and system privacy
  indicator stay visible while the session is active.
- The service stops and removes the orb if the user ends projection from
  Android's system UI, taps **Turn off**, turns it off in LocalPilot Vision,
  or revokes overlay permission.
- The running foreground service requires Android to show a persistent
  notification (and system privacy indicator) while the orb is on. This is a
  platform requirement, not an app choice.
- No AccessibilityService is used and no other app's content is inspected
  outside the single screenshot the user requests.

## 3. Verification

### Completed in this environment

- `npm run typecheck -w @aura/mobile` — pass.
- `npm run lint` — pass.
- Mobile Vitest suites (`tests/mobile-screen-orb.test.ts`,
  `tests/mobile-design-system.test.ts`, `tests/mobile-ux.test.ts`,
  `tests/mobile-ota.test.ts`) — pass.
- `npm run verify` — **pass (exit 0)**: lint, all workspace typechecks,
  **14 test files / 113 tests** and production build (desktop Vite/esbuild +
  mobile typecheck).
- `npx expo-modules-autolinking search --platform android` — lists local module
  `aura-screen-orb` (`isLocal: true`).
- `npx expo prebuild --platform android --no-install` — generated native project
  includes `SYSTEM_ALERT_WINDOW` in the app manifest.
- `cd apps/mobile && npx expo export --platform android` — **pass (exit 0)**:
  1150 modules bundled into a 19 MB Hermes Android bundle plus the Ionicons
  font, including the optional native Screen orb service and sheet.
- Local Android Gradle compilation of the module
  (`./gradlew :aura-screen-orb:compileDebugKotlin`) — **BUILD SUCCESSFUL**;
  `:app:processDebugMainManifest` also succeeded and the merged debug manifest
  contains `SYSTEM_ALERT_WINDOW`, `FOREGROUND_SERVICE`,
  `FOREGROUND_SERVICE_MEDIA_PROJECTION`, `POST_NOTIFICATIONS`,
  `AuraScreenOrbService` with `android:foregroundServiceType="mediaProjection"`
  and the non-exported `ScreenOrbActionReceiver`.
- Rendered UI check with a temporary react-native-web + Vite + headless
  Chromium harness at `390×844 @2x` (real mobile components, real tokens and
  Ionicons font; mock controller data): 14 screen states plus follow-up and
  settings-to-sheet interactions (16 renders) completed with zero application
  errors. Saved screenshots: `docs/ui-audit/mobile-screen-orb/`:
  - `assistant.png`, `assistant-orb-on.png`, `history.png`, `settings.png`,
    `settings-orb-on.png`
  - `session-empty.png`, `session-intake.png`, `session-result.png`,
    `session-streaming.png`, `session-followup.png`, `settings-orb-sheet.png`
  - `screen-orb-off.png`, `screen-orb-ready.png`, `screen-orb-on.png`,
    `screen-orb-error.png`, `screen-orb-unsupported.png`
- **EAS preview APK 0.3.0 finished** — build
  `6feebb7d-159a-4497-a510-65c8468cffde`, versionCode 3, runtime `0.3.0`,
  completed 2026-12-20T15:34:49Z; local artifact
  `artifacts/aura-preview-0.3.0.apk` (gitignored), 208 MB (217,186,296 bytes),
  SHA-256 `56a31f900ada1d08b57a7a5a24a09b00ebe1cf85d6eb557f3744efc209119619`.
  `aapt2 dump badging` / `xmltree` confirmed package `io.aura.visualassistant`,
  versionName `0.3.0`, versionCode `3`, label `LocalPilot Vision`,
  `SYSTEM_ALERT_WINDOW`, `FOREGROUND_SERVICE`,
  `FOREGROUND_SERVICE_MEDIA_PROJECTION`, `POST_NOTIFICATIONS`,
  `AuraScreenOrbService` with `foregroundServiceType=0x20` (`mediaProjection`)
  and non-exported `ScreenOrbActionReceiver`. Build page:
  <https://expo.dev/accounts/lintonsui/projects/aura/builds/6feebb7d-159a-4497-a510-65c8468cffde>.
- **Triple-runtime OTA published** — commit `e150b0a`, message “Android Screen
  orb with floating screen capture”, branch `preview`, platform Android:
  - runtime `0.1.0`: Android update `01a2941a-619b-703d-b594-2adea562e6f0`,
    group `83093132-e972-4daa-bfa8-b012099c51dd`.
  - runtime `0.2.0`: Android update `01a2941c-6798-713d-8985-ed45abd64bdb`,
    group `6f6fa530-7695-497b-8bac-bb688d3dca17`.
  - runtime `0.3.0`: Android update `01a2941e-93b1-7e3a-8c37-95c657ce01d6`,
    group `bed6941f-a2ba-4e92-ac5b-7f6e2c38cc02`.
  Manifest lookup returned HTTP 200 with matching `expo-update-id`, branch
  `preview` and app name `LocalPilot Vision` for all three runtimes.

### Not verified here (requires a physical Android phone)

- Actual overlay permission screen, notification permission prompt and Android
  `MediaProjection` consent dialog on a device.
- Real floating orb rendering/touch drag on Android SurfaceFlinger, capture
  frame freshness, orientation resize, and whether any OEM compositor includes
  the orb despite window removal (code removes it before capture).
- End-to-end tap → app launch → auto-analysis on device, and applying the new
  APK/OTA update on device.
- No physical Android/iOS device or emulator is attached to this environment.

## 4. Manual phone checklist

1. Install the new `0.3.0` preview APK (runtime `0.3.0`).
2. Open **Assistant → Screen orb → Allow display**; enable **Display over other
   apps** for LocalPilot Vision and return.
3. Tap **Turn on orb**; allow notifications if asked and allow screen capture
   in Android's dialog.
4. Tap **Done**, press Home (or open another app); confirm the floating orb is
   visible and the persistent notification says **Screen orb is on**.
5. Open a busy page (for example Settings or a website), tap the orb once;
   confirm LocalPilot Vision opens to **Screen scan**, starts analysing the
   captured screen, and the screenshot does not include the orb itself.
6. Drag the orb while on another app and verify its position survives leaving
   and reopening the app.
7. Use **Follow up on this image** to ask a specific question about the screen.
8. Tap **Turn off** in the notification and confirm the orb disappears; turn it
   back on from **Settings → Screen orb**; rotate the device with an app that
   supports landscape and try another scan; check that revoking overlay
   permission or stopping capture from Android's system UI removes the orb.

## 5. OTA and native runtime notes

- This feature adds native Android code, permissions and a foreground service,
  so it requires the new `0.3.0` build (`versionCode 3`). JS/UI changes after
  this build can stay OTA within runtime `0.3.0`.
- The JS bundle uses the optional native-module lookup, so runtimes `0.1.0`
  and `0.2.0` can still receive compatible UI bundles; on those binaries the
  Screen orb sheet honestly reports **Not available in this build**.
- Model cache and local sessions remain under app documents and are untouched
  by installing the new APK or applying an OTA bundle.

