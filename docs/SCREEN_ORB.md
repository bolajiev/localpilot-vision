# LocalPilot Vision — Screen Orb & On-Screen Answer Sheet

> **Daylights Optics update (source):** the floating orb is now a **Daylight lens** (ink disc, paper open ring, signal-orange sun, cobalt arc) and the native result sheet is paper with an orange top stripe, ink text, cobalt `Open in LocalPilot` and `Kept on this phone`. The Kotlin source changes are in `OrbOverlayView.kt` / `ResultOverlayView.kt`; they have not been rebuilt into an APK or run on a physical device in this environment. All setup, capture-consent, drag/down-dismiss, copy/open and History behaviors below are unchanged.


The Screen Orb is a real Android floating **Daylight lens**: a small draggable
ink disc with a paper open ring, signal-orange sun and cobalt arc. Tap it while
using any other app and the answer pops up **over that app** in a paper bottom
sheet with an orange top stripe.
You never have to switch back to LocalPilot Vision to read the answer. Pull the
sheet down (or tap its chevron) to close it; the orb returns.

Example: tap the orb over a settings page, a website or a document. The result
sheet slides up saying `Reading this screen`, runs VisionPsy2 locally, streams
the answer, and leaves **Copy** / **Open in LocalPilot** actions. Copy uses the
native clipboard; Open in LocalPilot opens the saved `Screen scan` session in
the app. Every scan is saved to **History** on this phone.

## 1. What changed in 0.4.0

### On-screen result sheet (no app switch)

- **`ResultOverlayView`** is a native bottom-docked window
  (`TYPE_APPLICATION_OVERLAY`, `Gravity.BOTTOM`, `MATCH_PARENT` width,
  `WRAP_CONTENT` height, `FLAG_NOT_FOCUSABLE | FLAG_LAYOUT_NO_LIMITS`). It is
  one open surface with rounded top corners, a grab handle, small orb mark +
  `Screen result` label, and a chevron-down close target:
  - **Loading**: a real indeterminate spinner, `Reading this screen`, and a
    real state line (`Getting ready…` while the model loads /
    `Understanding image…` while inferring).
  - **Streaming/complete**: the answer appears at 19sp with 1.3 line spacing,
    streamed token by token from the real local run; no fake timeline.
  - **Error**: `Could not finish` with the real error message; no fake answer.
  - **Drag down to close**: `onTouchEvent` tracks raw Y, translates the sheet
    with the finger, and dismisses when dragged past `84 dp` or flung faster
    than `650 dp/s`; otherwise springs back. Dragging works anywhere on the
    sheet except the clickable action labels. The top-right chevron also
    closes.
  - **Actions on complete**: `Copy` puts the answer on the Android clipboard
    and briefly shows `Copied`; `Open in LocalPilot` launches the app with the
    saved session id; a quiet `On this phone` label closes the row.
  - Slide-in/out animations (`280 ms` decelerate / `180 ms` accelerate), no
    nested cards or tag pills inside the sheet, accessibility labels for close/
    copy/open, and a `Result ready` announcement when complete.
- **No Activity launch on scan**: `AuraScreenOrbService.finishCaptureSuccess`
  now shows the overlay sheet and emits `onScreenScanReady`; it does not call
  `startActivity`. The app stays in the background while JS (`useAuraMobile` →
  `startScreenOrbScan`) runs local inference. A foreground service keeps the
  app process (and JS runtime) alive during this work.
- **Real overlay state bridge**: `updateResultOverlayAsync({ state, text,
  detail, sessionId })` updates the native sheet on every real transition:
  loading → streaming tokens → complete, or error. The first loading update
  includes the new conversation id; the complete state enables
  `Open in LocalPilot`.
- **Open in LocalPilot**: the sheet writes the pending session id to private
  SharedPreferences, launches the singleTask activity with
  `ACTION_OPEN_SESSION`, and `consumePendingOpenSessionAsync` returns it once.
  JS navigates to that session (or a cold-started app does after the store
  loads).
- **Orb visibility**: the orb window is removed during capture and stays hidden
  while the result sheet is visible. Closing the sheet restores the orb; opening
  LocalPilot Vision hides both orb and sheet.
- **No ghost orb**: if the app task/JS runtime is torn down, the module
  `OnDestroy` stops the foreground service (the local model lives in JS, so an
  orb without the app could not answer).
- **Backward compatibility**: `getStatusAsync` now includes
  `overlayResultSupported: true` in 0.4.0. Older binaries `0.3.0` (which lack
  the result overlay) take the previous fallback: JS detects
  `overlayResultSupported === false` and opens LocalPilot Vision into a
  `Screen scan` session as before. `0.1.0`/`0.2.0` have no orb module and show
  an honest unavailable notice. `otaRuntimes` is
  `["0.1.0", "0.2.0", "0.3.0", "0.4.0"]`; version is `0.4.0` / Android
  `versionCode 4`.

### The rest of the native layer (from 0.3.0, updated)

- **`AuraScreenOrbModule`** — JS bridge:
  - `getStatusAsync()` → overlay permission, orb active, projection active,
    `overlayResultSupported`
  - `openOverlaySettingsAsync()` → system **Display over other apps** screen
  - `requestEnableAsync()` → requests notification permission on Android 13+
    (optional), then launches Android's `MediaProjection` consent dialog; on
    approval starts the foreground service and resolves when ready
  - `disableAsync()` → stops the service and removes orb/sheet
  - `consumePendingScanAsync()` → returns and clears one pending screenshot
    URI/size/dimensions (cache path validated under `cache/aura/screen-orb`)
  - `updateResultOverlayAsync(record)` → updates/streams/completes the native
    result sheet
  - `consumePendingOpenSessionAsync()` → returns and clears one session id
    requested by `Open in LocalPilot`
  - emits `onScreenOrbStateChanged` and `onScreenScanReady`; lifecycle events
    hide orb/sheet while LocalPilot Vision is foreground.
- **`AuraScreenOrbService`** — foreground service with
  `android:foregroundServiceType="mediaProjection"`:
  - starts foreground with
    `ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION` **before**
    `getMediaProjection(...)`;
  - registers `MediaProjection.Callback` before `createVirtualDisplay(...)`;
  - keeps one `VirtualDisplay` + `ImageReader` session, resizes the reader with
    `setSurface` on orientation changes on Android 11+;
  - persistent low-importance notification (`Screen orb is on`) with a
    **Turn off** broadcast action (`ScreenOrbActionReceiver`);
  - stops if the system ends projection, overlay permission is revoked, or JS
    tears down, removing orb, sheet and notification.
- **`OrbOverlayView`** — custom canvas-drawn 64 dp touch target with an ink
  glass disc, paper halo and open ring, signal-orange sun, cobalt inner arc
  and an orange dashed sighting tick while scanning; tap to scan, drag to move
  with position saved in SharedPreferences; accessible content description
  `Scan this screen with LocalPilot Vision`. (Daylights source update — native
  APK rebuild/device verification pending.)
- **`ScreenOrbRuntime`** — process-local state/listener bridge between module,
  service, Activity lifecycle and JS (`overlayVisible`, pending open session).

Manifest additions (merged from the module's manifest):
`SYSTEM_ALERT_WINDOW`, `FOREGROUND_SERVICE`,
`FOREGROUND_SERVICE_MEDIA_PROJECTION`, `POST_NOTIFICATIONS`, the
`AuraScreenOrbService` service with `foregroundServiceType="mediaProjection"`,
and the non-exported `ScreenOrbActionReceiver`. No new npm package or
third-party native SDK was added.

### Capture and answer flow

1. User opens **Assistant → Screen orb** (or **Settings → Screen orb**) and taps
   through the real system steps in `ScreenOrbSheet`:
   **Allow display** → return → **Turn on orb** → Android notification
   permission (if needed) → Android screen-capture consent → **orb is on**.
2. When LocalPilot Vision goes to the background, the service adds the overlay
   orb (hidden while LocalPilot Vision is foreground).
3. On tap, the service marks scanning, **removes the orb window first**, waits
   `170 ms` for a compositor frame without the orb, waits for an `ImageReader`
   frame newer than the hide timestamp (1.5 s timeout fallback), converts the
   RGBA frame to a Bitmap (row-stride padding cropped), saves a JPEG quality 90
   under `cache/aura/screen-orb/`, writes the pending marker to
   SharedPreferences, shows the result sheet in loading state, and emits
   `onScreenScanReady`.
4. JS (`useScreenOrb` + `App.tsx`) consumes the scan even while the Activity is
   paused, calls `aura.startScreenOrbScan(scan)`, and keeps the user's current
   app on screen. `startScreenOrbScan` creates a `work`/`Screen scan` session,
   persists the screenshot, and runs local inference with `overlay: true`;
   `runAnalysis` mirrors real loading, token streaming, complete and error
   states into the native sheet. A send-in-flight guard prevents double sends.
5. The sheet shows the live answer. **Copy** copies it; **Open in LocalPilot**
   opens the saved session; drag down or the chevron dismisses the sheet and
   the orb returns. The screenshot and result are stored in app-private
   storage exactly like other captures; nothing is uploaded unless the existing
   explicit share/handoff flow is used.

## 2. Mobile UI pass: less chat, fewer boxes, no tags

We looked at interaction patterns in apps that solve the same job — **Shazam**
(one big circular action, result sheet, drag down to dismiss), **Google
Lens / Circle to Search** (answer in a bottom sheet over the current screen),
and editorial AI answer layouts like **Perplexity / Arc Search** (open type,
hairlines, no chat cards) — and applied them without copying any visual assets.

- **Assistant (`AssistantScreen.tsx`)** — no boxed capture card, no
  Photo/Document/Screen tags, and **no Recent results** (History is one tab
  away). New open layout: `What do you see?` hero, one big white circular
  **Take photo** button, quiet **Choose from library** action, a borderless
  **Screen orb** row (`Set up` / `Turn on` / `On`), and a borderless
  **Desktop link** row. No permanent cards/boxes.
- **Session (`SessionScreen.tsx`, `MessageBubble.tsx`)** — no chat bubbles,
  no boxed Instruction/Result cards or tag pills, no preset selector.
  - Empty state: `Add an image.` typography, big circular camera action, quiet
    library action.
  - Intake: edge-to-edge rounded preview, `Ask anything` optional field,
    single filled **Analyze image** button and quiet **Add another image**.
  - Result: open editorial answer in the new 19/28 `answer` type token, quiet
    Copy / Share / Edit text actions, timestamp/`Edited · original kept` line,
    no container borders. Original result reveals behind a thin left rule.
  - Processing: real `Getting ready…` / `Understanding image…` line, elapsed
    time, progress bar while loading, quiet **Stop** action — no card.
  - Error: inline icon + text + quiet **Try again** / **Dismiss**.
  - **Follow up on this image** is a quiet centered action; the follow-up
    bottom sheet is titled **Ask about this image**.
- **History (`HistoryScreen.tsx`)** — open list with hairline separators,
  54 dp thumbnails, two-line result snippet and relative time; no outer card
  box.
- **ScreenOrbSheet** — borderless two-step permission checklist; new copy
  explains the answer pops up over the current app and can be pulled down to
  close; an honest notice appears on older 0.3.0 binaries that still open the
  app; privacy note updated (`image, answer and history stay on this phone`).
- **Settings** — Screen orb copy updated (`The answer pops up there.`).
- Internal preset values (`understand` / `read` / `work`) and default
  questions still exist in data/config and for orb scans; the visible
  Photo/Document/Screen tag control is simply no longer rendered anywhere.

## 3. Permissions and privacy

| Step | System UI | Why |
| --- | --- | --- |
| Display over other apps | Android `ACTION_MANAGE_OVERLAY_PERMISSION` | Allows the orb and the result sheet to float above other apps |
| Notifications (Android 13+) | Runtime permission request when turning on | Shows the required foreground-service notification with **Turn off**; denying it does not block orb use |
| Screen capture | `MediaProjectionManager.createScreenCaptureIntent()` | Required by Android for screen capture; the system shows its own consent/indicator |

- The orb does **not** capture continuously. The `VirtualDisplay` session is
  kept alive after the one consent so a tap is instant, but a screenshot is
  only read when the user taps the orb. The notification and system privacy
  indicator stay visible while the session is active.
- The answer sheet is only shown in response to a tap; it carries no ads or
  remote content. Copy uses the local Android clipboard; no network call is
  added by the overlay.
- The service stops and removes orb/sheet if the user ends projection from
  Android's system UI, taps **Turn off**, turns it off in LocalPilot Vision,
  revokes overlay permission, or the app JS runtime is torn down.
- The running foreground service requires Android to show a persistent
  notification (and system privacy indicator) while the orb is on. This is a
  platform requirement, not an app choice.
- No AccessibilityService is used and no other app's content is inspected
  outside the single screenshot the user requests.

## 4. Verification

### Completed in this environment

- `npm run verify` — **pass (exit 0)**: lint, all workspace typechecks,
  **14 test files / 115 tests** and production build (desktop Vite/esbuild +
  mobile typecheck).
- Mobile Vitest suites (`tests/mobile-screen-orb.test.ts` (9),
  `tests/mobile-design-system.test.ts` (9),
  `tests/mobile-ux.test.ts` (4), `tests/mobile-ota.test.ts` (3)) — pass.
  Screen orb tests assert the result-sheet view/gesture/actions, in-place
  flow (service scan path does not call `startActivity`), background state
  bridge, legacy fallback, absence of Recent results/preset tags/Group boxes,
  and the 0.4.0 runtime bump.
- `npx expo-modules-autolinking search --platform android` — lists local module
  `aura-screen-orb` (`isLocal: true`).
- `npx expo prebuild --platform android --no-install` — succeeds; generated app
  manifest includes `SYSTEM_ALERT_WINDOW`.
- `cd apps/mobile && npx expo export --platform android` — **pass (exit 0)**:
  1150 modules bundled to a 19 MB Hermes bundle + 390 KB `Ionicons.ttf`.
- Local Android Gradle compilation of the module
  (`./gradlew :aura-screen-orb:compileDebugKotlin`) — **BUILD SUCCESSFUL**
  (one deprecation warning for `announceForAccessibility`; no errors);
  `:app:processDebugMainManifest` previously confirmed the merged permissions
  and `AuraScreenOrbService` (`foregroundServiceType="mediaProjection"`).
- Rendered UI check with a temporary react-native-web + Vite + headless
  Chromium harness at `390×844 @2x` (real mobile components, tokens and
  Ionicons, synthetic device-settings image, mock controller data): **18
  screens/interactions**, zero application errors, saved in
  `docs/ui-audit/mobile-orb2/`:
  - `assistant-empty.png`, `assistant.png`, `assistant-orb-on.png`,
    `history.png`
  - `session-empty.png`, `session-intake.png`, `session-result.png`,
    `session-streaming.png`, `session-followup.png`
  - `settings.png`, `settings-orb-on.png`, `settings-orb-sheet.png`
  - `screen-orb-off.png`, `screen-orb-ready.png`, `screen-orb-on.png`,
    `screen-orb-error.png`, `screen-orb-unsupported.png`, `screen-orb-old.png`
- **EAS preview APK 0.4.0 finished** — build
  `dd11df86-81b2-40df-aebd-b1aac77121b3`, versionCode 4, runtime `0.4.0`,
  completed 2026-12-20T17:30:13Z; local artifact
  `artifacts/aura-preview-0.4.0.apk` (gitignored), 208 MB (217,205,280 bytes),
  SHA-256 `1a9870bbd6d3f59b43ad5edafb4e83e94497e1afb307c877a3b0524c7124927a`.
  `aapt2 dump badging` / `xmltree` confirmed package `io.aura.visualassistant`,
  versionName `0.4.0`, versionCode `4`, targetSdk 36, label
  `LocalPilot Vision`, permissions `SYSTEM_ALERT_WINDOW`,
  `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_MEDIA_PROJECTION`,
  `POST_NOTIFICATIONS`, `AuraScreenOrbService` with
  `foregroundServiceType=0x20` (`mediaProjection`) and non-exported
  `ScreenOrbActionReceiver`. Build page:
  <https://expo.dev/accounts/lintonsui/projects/aura/builds/dd11df86-81b2-40df-aebd-b1aac77121b3>.
- **JS-only motion + History cleanup OTA published** — commit `0a83061`
  (`Smooth mobile transitions and History data cleanup`), no APK rebuild:
  runtime `0.1.0` `01a298a2-2d66-7d60-a328-abd865051dc8`, `0.2.0`
  `01a298a4-9dec-75c8-ac96-191fd559c871`, `0.3.0`
  `01a298a7-0b20-7fe5-b03a-b71cc2117929`, `0.4.0`
  `01a298a9-744f-7b20-808d-46fda82bc92d`; all four manifests HTTP 200.
- **Quadruple-runtime OTA published** — commit `d1333b4`, message “Screen orb
  on-screen answer sheet and cardless mobile UI”, branch `preview`, platform
  Android:
  - runtime `0.1.0`: Android update `01a29486-164a-7e8b-a4fc-e9b8d6271eb8`,
    group `b03f2487-1fdd-493c-8a76-334c9ad20cc1`.
  - runtime `0.2.0`: Android update `01a29488-4cde-7d7a-986b-74e6ee39a701`,
    group `53b47ca9-244a-4dcd-bba5-ac0b6c950d94`.
  - runtime `0.3.0`: Android update `01a2948a-731e-744b-a644-41afbd24b03c`,
    group `7f2c31b9-eb94-4a96-8d14-3c45140d87ac`.
  - runtime `0.4.0`: Android update `01a2948c-e54a-7156-8c76-0b26f0085a10`,
    group `608bfb5b-5d09-4a97-9b64-494bab21e221`.
  Manifest lookup returned HTTP 200 with matching `expo-update-id`, branch
  `preview` and app name `LocalPilot Vision` for all four runtimes.

### Not verified here (requires a physical Android phone)

- Rendering and touch-dragging the native `ResultOverlayView` over other apps
  on a real Android compositor/OEM, including slide animation, fling/dismiss
  threshold, bottom inset/navigation bar spacing and landscape.
- Background JS inference while LocalPilot Vision's Activity is paused, token
  streaming into the overlay, and the `Open in LocalPilot` handoff from the
  sheet into the saved session.
- Actual overlay permission, notification permission and MediaProjection
  consent dialogs on device; capture frame freshness; whether any OEM
  compositor includes the orb despite window removal.
- Installing the 0.4.0 APK and applying the OTA on device (no device/emulator
  is attached to this environment).

## 5. Manual phone checklist

1. Install the new `0.4.0` preview APK (runtime `0.4.0`).
2. Open **Assistant → Screen orb → Allow display**; enable **Display over other
   apps** for LocalPilot Vision and return.
3. Tap **Turn on orb**; allow notifications if asked and allow screen capture.
4. Tap **Done** and press Home (or open another app). Confirm the orb floats
   over that app and the persistent notification says **Screen orb is on**.
5. Open a busy page (Settings or a website) and tap the orb once. **Confirm
   LocalPilot Vision does not open**: a `Screen result` sheet should slide up
   over the current app, show `Reading this screen` / `Getting ready…` (real
   model loading), then stream the answer.
6. While it is loading/streaming, drag the sheet down — it should follow the
   finger and dismiss; the orb should return. Tap the orb again and let it
   finish.
7. Tap **Copy**, paste into another app to verify the answer copied; tap
   **Open in LocalPilot** and confirm the saved **Screen scan** session opens
   with the screenshot and result. Check **History** shows the scan. Check
   Assistant has no Recent results and no Photo/Document/Screen tags.
8. Tap the orb again, drag down to close; tap the orb and use the sheet's
   chevron close instead; drag the orb itself while on another app and verify
   its position persists.
9. Turn it off from the notification and confirm orb/sheet disappear; turn it
   back on from **Settings → Screen orb**; rotate in a landscape-capable app
   and try another scan; revoke overlay permission and confirm the orb goes
   away.

## 6. OTA and native runtime notes

- The on-screen result sheet requires native code added in `0.4.0`
  (`versionCode 4`). JS/UI changes after this build can stay OTA within runtime
  `0.4.0`.
- The JS bundle keeps optional guards so runtimes `0.1.0`, `0.2.0` and `0.3.0`
  still load: `0.3.0` falls back to opening LocalPilot Vision for the scan;
  `0.1.0`/`0.2.0` show the unavailable notice for the orb. The new mobile UI
  itself ships to all four runtimes as JS.
- Model cache and local sessions remain under app documents and are untouched
  by installing the new APK or applying an OTA bundle.
