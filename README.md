# LocalPilot Vision

[![LocalPilot Vision — See it. Know it. Keep it local.](design/daylights-optics/marketing/hero-light.png)](design/daylights-optics/marketing/hero-light.png)

**See it. Know it. Keep it local.** LocalPilot Vision (the repository uses `AURA` / `@aura` internally for stable data paths and packages) is a **private optical instrument for your screen and surroundings** — an Android app and desktop app built for the **[VisionPsy Hackathon: Build Agents That See](https://dorahacks.io/hackathon/visionpsy/detail)** (Tether, online 11–17 January 2027), **Track 01 · Everyday apps**.

The current **LocalPilot Vision Home** design is a dark instrument system shared by Android and desktop: near-black canvas, charcoal cards, blue local accents and signal orange for capture and primary actions. Real **QVAC VisionPsy2-850M** inference runs locally through `@qvac/sdk@0.27.0` for image understanding, document reading and screenshot help, and conversations can move between Android and Windows/Linux desktop with explicit consent over images.

> **Design:** [LocalPilot Vision Home design system](docs/DESIGN_SYSTEM.md) · [identity board](design/daylights-optics/boards/brand-board.png) · [mobile board](design/daylights-optics/boards/mobile-board.png) · [desktop board](design/daylights-optics/boards/desktop-board.png) · [marketing kit](design/daylights-optics/marketing/) · **[App UI Studio is live →](https://localpilot-vision-studio.vercel.app)** ([docs](docs/APP_UI_STUDIO.md)) — edit the real Android + desktop app UI screens and export PNG + JSON

Submission alignment, the ready-to-paste project blurb, a two-minute demo
storyboard, and remaining user actions (public repo link + demo video upload)
are in **[docs/HACKATHON.md](docs/HACKATHON.md)** and the short
**[RESULTS.md](RESULTS.md)**.

## Download the desktop app

> **Where LocalPilot Vision lives right now:** the **desktop app 0.2.0 is live** on GitHub Releases (tray helper: Setup-only window, capture bar, screenshot snip, waiting answer panel, persistent main-process model worker) — see the download links below. The **Android preview OTA is live** on the `preview` branch for runtimes `0.1.0`–`0.4.0` (open the installed preview app → Settings → App updates → Check for updates, or relaunch): **LocalPilot Vision Home dark instrument UI**, capture-first fresh sessions, full photo preview, no Edit button, Android 15+ keyboard lift, camera/library chooser, and the GPU/CPU speed pass (records `evaluation/outputs/mobile-ota-speed-fix.json` and `evaluation/outputs/mobile-ota-keyboard-fix.json`). It is JS-only: the app icon and native orb/result-sheet palette need a future APK build. See [docs/MOBILE_COMPANION.md](docs/MOBILE_COMPANION.md), [docs/DESKTOP_REDESIGN.md](docs/DESKTOP_REDESIGN.md) and [docs/UPDATES.md](docs/UPDATES.md).

**GitHub repository:** <https://github.com/bolajiev/localpilot-vision>  
**Desktop release `desktop-v0.2.0` (slim helper build):** <https://github.com/bolajiev/localpilot-vision/releases/tag/desktop-v0.2.0>
**Size:** Windows installer **~283 MB**, Linux AppImage **~351 MB** (same slim QVAC runtime as 0.1.1).

- **Windows x64 installer (unsigned preview):** [LocalPilot-Vision-0.2.0-Setup.exe](https://github.com/bolajiev/localpilot-vision/releases/download/desktop-v0.2.0/LocalPilot-Vision-0.2.0-Setup.exe) — unsigned preview. Windows SmartScreen may warn because it is not code-signed; choose **More info → Run anyway** if you trust this build.
- **Linux x64 AppImage:** [LocalPilot-Vision-0.2.0-linux-x86_64.AppImage](https://github.com/bolajiev/localpilot-vision/releases/download/desktop-v0.2.0/LocalPilot-Vision-0.2.0-linux-x86_64.AppImage) — `chmod +x` and run.

**How desktop 0.2.0 works:** on first run the only main window is **Setup & settings**. Download the pinned VisionPsy2-850M model there (about 550 MB; cached under local app-data `models` and reused across updates), optionally turn on the floating orb, pair a phone, then **Finish setup** to hide the window to the tray. Press `Ctrl+Shift+Space` (`Cmd+Shift+Space` on macOS) or click the tray icon for the tiny capture bar — **Screen**, **Window**, **Area** (drag-to-snip) or **Image** — then the panel waits for your question before running local inference. Recent scans live in the tray menu. Full first-run notes are in [`.github/DESKTOP_RELEASE_NOTES.md`](.github/DESKTOP_RELEASE_NOTES.md). Windows runtime behavior is not tested on a Windows host in this environment.

> **Verification status in this environment (honest summary).** The repository
> was built and verified on a headless Linux x64 VPS with no physical Android
> device, no Windows machine, and no live Supabase project. **Real local
> VisionPsy2-850M inference, the full test suite, production builds, the
> Linux Electron smoke test under Xvfb, and an Android JS export were run here.**
> Physical Android install/launch and on-device inference, Windows packaging/launch,
> and live Supabase sync/pairing/handoff/revocation/account-deletion were **not**
> executed. See [Verification status](#verification-status).

## What LocalPilot Vision does

- **Three presets over one vision engine** (`packages/core`):
  - **Understand** — inspect objects, scenes, diagrams and photos.
  - **Read** — summarise labels/letters and extract fields with uncertainty
    marked and a structured extraction helper available.
  - **Work** — explain desktop screenshots, errors and next steps without
    claiming to act.
- **Real local vision inference** through `@qvac/sdk@0.27.0` and the official
  QVAC VisionPsy2 runtime (`llamacpp-completion`). No cloud vision API, mock, or
  hardcoded answer path exists. Model/runtime/device/latency are recorded on
  every answer. On desktop the model runs inside the Electron main process; on
  mobile it runs in the Expo app via the QVAC React Native runtime.
- **Reviewable, editable output** — answers can be edited while the raw model
  output is kept (`content` vs `originalContent`); edits sync as newer
  timestamps and never silently overwrite a newer edit.
- **Cross-device handoff** — sign in on both devices, pair with a short-lived
  one-time QR/deep-link token, and continue a conversation with text context in
  either direction. Handoff creates a `handoffs` record visible in the other
  device's inbox. Images are **not** uploaded unless the user explicitly ticks
  the attachment and confirms upload.
- **Explicit attachment sharing** — private Supabase Storage bucket, per-user
  path RLS, short-lived signed URLs (60 s), MIME/size validation, explicit
  consent gate in the core package and UI.
- **Safe actions only** — copy answer text, save a LocalPilot Vision note inside app data,
  and copy a single-line suggested command **without executing it**. Every
  action is previewed and confirmed; there is no shell execution, UI automation,
  form submission, or destructive action.
- **Mobile dark instrument companion** — the phone app follows the **LocalPilot Vision Home** dark design: bottom tabs Assistant / History / Settings; **Photo scanner** home with orange **Scan photo**, **Import from library**, Screen orb toggle, Desktop link and real Recent scans (dashed `No scans yet` empty state or the three newest sessions); **Chat** session screen with the captured photo, right-aligned question bubble, `LocalPilot Vision · On-device` answer, Copy / Share actions and a rounded composer (+ asks **Take photo** vs **Choose from library**, orange arrow sends; keyboard lifts the composer on Android 15+ edge-to-edge); **History** grouped Today / Yesterday with 72px thumbnails and the orange `Incomplete · 1h ago` state; **Settings** cards for On-device AI (**Set up** when the local model is not ready), Screen orb, Sync sessions, Desktop link, storage (`Sessions` / `Entries` / `Photos` / `Used`), **Clear sessions and photos**, **Check for updates** and the version footer. Palette `#0A0B0D` canvas, `#141519` cards, `#24262C` borders, `#F5F5F0` ink, `#8C9BFF` blue icons, `#FF5A14` orange actions; Bricolage Grotesque + Instrument Sans bundled. QVAC local VisionPsy2 inference, fresh capture session, full photo preview, legacy original-content preservation, sync/pairing/handoff, Screen orb, updates, storage and OTA behavior are preserved. Speed: Android GPU (Vulkan/OpenCL + `openclCacheDir`) with CPU fallback, 4 threads, image 96 tokens, reply 48 tokens, context 2048, compact prompts (25-word replies), eager startup preload. See [docs/MOBILE_COMPANION.md](docs/MOBILE_COMPANION.md).
- **Android Screen orb + on-screen answer sheet** — a real floating **Daylight lens** over other apps: allow **Display over other apps** and screen capture once, leave LocalPilot Vision, then tap the draggable lens while viewing any app. **The answer pops up right over that app** in a native bottom sheet (no switching back to LocalPilot): ink disc with a paper open ring, signal-orange sun and cobalt arc; the paper result sheet carries an orange top stripe, real `Reading this screen` / model-loading state, streamed local VisionPsy2 answer, **Copy**, cobalt **Open in LocalPilot**, `Kept on this phone`, and drag-down or chevron close. Every scan is saved to **History**. Setup, status and **Turn off** live in **Assistant / Settings → Screen orb** and the persistent notification. The native result sheet requires the `0.4.0` APK; `0.3.0` falls back to opening the app and older binaries show an honest unavailable notice. The Kotlin overlay source now draws the Daylights lens and sheet, but native runtime behavior still needs physical-device verification. See [docs/SCREEN_ORB.md](docs/SCREEN_ORB.md).
- **Desktop tray helper + capture bar + snip + waiting panel (0.2.0)** — the Electron app is no longer a Home/History/Activity dashboard. **Setup & settings** is the only main window (Local AI download/status/backend label, capture explanation, optional floating orb off by default, Phone link/pairing/handoff, update check, clear scans, Finish setup). Everyday use is a tray icon, `Ctrl+Shift+Space`, and a compact opaque capture bar: **Screen**, **Window** (real window picker), **Area** (frozen-screen drag snip with DPR crop), **Image**. The answer panel waits with preview + input + **Explain this / Read the text / What’s wrong?** chips and creates nothing until asked; answers stream with Stop / Try again / Copy / Save note and follow-up composer. Recent scans open from the tray. Same LocalPilot Vision Home dark palette in a solid, PC-native layout (`helper.css`). Model work runs in a persistent main-process worker preloaded once at startup; the resolved GPU/CPU backend is cached in `userData/backend.json` (GPU first, automatic CPU fallback, env override). Local inference, storage, sync/pairing/handoff, safe actions and updates are preserved. See [docs/DESKTOP_REDESIGN.md](docs/DESKTOP_REDESIGN.md).
- **App UI Studio — editable canvas for the Android + desktop app UI** (live at <https://localpilot-vision-studio.vercel.app>; `apps/studio`, `npm run dev:studio`) — 13 app/desktop screens. The 6 Android screens (Home / Photo scanner, Chat, History, Settings, Welcome, Screen orb) now mirror the dark 360×760 **LocalPilot Vision Home** project: `#0A0B0D` canvas, `#141519` cards, `#24262C` hairlines, `#8C9BFF` icon accents, `#FF5A14` actions and Bricolage Grotesque + Instrument Sans. The 7 desktop screens (Assistant, Capture intake, Observation sheet, Contact sheet, Field notes, Night Optics, Settings) stay in Daylights paper. Click any text to rewrite it, remove/restore components from the canvas or layer list, switch screens, preview without controls, then **Download PNG** (clean 1080×2280 Android / 1920×1290 desktop export), **JSON** (editable state) or **Copy brief** for handoff. See [docs/APP_UI_STUDIO.md](docs/APP_UI_STUDIO.md).
- **One deliberate design system — LocalPilot Vision Home dark** — near-black `#0A0B0D` canvas, `#141519` cards, `#24262C` hairlines, `#F5F5F0` ink, `#8C9BFF` blue local accents/icons and `#FF5A14` signal orange for capture/primary actions. **Bricolage Grotesque** (display) and **Instrument Sans** (UI/body/answers) are bundled locally under the SIL OFL; system mono is reserved for real measurements. The open-ring / orange-sun / blue-arc mark carries identity from app icons and tray mark to the rail, answers and overlay. Both Android (`apps/mobile/src/theme.ts`) and desktop (`packages/ui-tokens/src/theme.css` + `apps/desktop/src/home.css`) use these rules; Daylights Optics is kept only as historical boards/docs. Both apps share the compact speed budget (`96` vision tokens, `48` max new tokens, context `2048`, 4 threads, 25-word replies) and eager preload. Motion is one signature: the aperture closes to scan and opens with the answer, fully disabled under reduced motion. See [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md), [docs/UI_AUDIT.md](docs/UI_AUDIT.md) and [docs/TEST_PROTOCOL.md](docs/TEST_PROTOCOL.md).
## Repository layout

```text
aura/
├── apps/
│   ├── desktop/        Electron + React + Vite desktop client (Windows/Linux/macOS)
│   ├── mobile/         Expo + React Native mobile client (Android first)
│   └── studio/         App UI Studio — editable Android + desktop app UI canvas (React + Vite)
├── packages/
│   ├── schemas/        Shared Zod schemas + inferred TypeScript types
│   ├── core/           Prompts, presets, conversation/message rules, consent, safety, errors
│   ├── ai/             VisionProvider interface, QVAC VisionPsy2 provider, VisionService, model catalog
│   ├── sync/           Sync envelopes, conflict merge, outbox, Supabase client/service
│   └── ui-tokens/      LocalPilot Vision Home dark tokens (plus legacy Daylights tokens)
├── supabase/
│   ├── migrations/     Postgres tables, RLS, pairing/edit/delete RPCs, private storage bucket
│   ├── seed.sql        No demo secrets/accounts
│   └── functions/      delete-account Edge Function (service role stays server-side)
├── evaluation/         Synthetic cases, real model outputs, RESULTS.md, artifacts
├── scripts/            run-evaluation.ts, desktop-smoke.mjs, generate-eval-images.py
├── tests/              Vitest + Testing Library suite
├── design/             Daylights Optics boards, app icon/mark assets, marketing kit + launch film
├── docs/               DESIGN_SYSTEM, HACKATHON, ARCHITECTURE, DECISIONS, AI_PIPELINE, SECURITY, TEST_PROTOCOL, POST_HACKATHON
├── RESULTS.md          Short DoraHacks results entry (links to evaluation/RESULTS.md)
├── evaluation/RESULTS.md  Full three-case report with images, outputs, corrections, metrics
├── .env.example        Placeholder-only environment template
└── README.md
```

## Prerequisites

- **Node.js >= 22.17.0** and **npm >= 10.9.0** (uses npm workspaces).
- **Linux or Windows desktop** for Electron. Building Windows installers with
  `electron-builder` is intended to run on Windows (or with Wine/CI); it was not
  run here.
- **Android build:** Android Studio + Android SDK/NDK + a physical device or
  emulator, and the Expo/QVAC native prerequisites (`expo-device`,
  `expo-modules-core`, `expo-build-properties`, `react-native-bare-kit` are
  declared in `apps/mobile/package.json`).
- **Model files:** the two VisionPsy2-850M GGUF files below (about 550 MB).
- Optional: Python 3 + Pillow to regenerate the synthetic evaluation images.
- Optional: Supabase CLI + a Supabase project for real sync/pairing.

## Setup

### 1. Install dependencies

```bash
npm install --legacy-peer-deps
```

`--legacy-peer-deps` is needed because `@qvac/sdk` declares optional
Expo/Electron/Bare peer dependencies and the workspace spans Electron, Expo and
Node packages with overlapping peer ranges.

### 2. Download the local VisionPsy2-850M model

The model is Apache-2.0 and published at
<https://huggingface.co/qvac/VisionPsy2-850M-GGUF>. Download both files into
`.models/` (gitignored) and verify them:

```bash
mkdir -p .models
curl -L --fail -o .models/VisionPsy2-850M-q4_k_m-imat.gguf \
  https://huggingface.co/qvac/VisionPsy2-850M-GGUF/resolve/main/VisionPsy2-850M-q4_k_m-imat.gguf
curl -L --fail -o .models/mmproj-VisionPsy2-850M-q8.gguf \
  https://huggingface.co/qvac/VisionPsy2-850M-GGUF/resolve/main/mmproj-VisionPsy2-850M-q8.gguf
sha256sum .models/*.gguf
```

Expected sizes and SHA-256 hashes (these match the `@qvac/sdk@0.27.0` registry
constants):

| File | Bytes | SHA-256 |
| --- | --- | --- |
| `VisionPsy2-850M-q4_k_m-imat.gguf` | 463,741,120 | `099b4eb34a15721bcc30f0213b8e46de86b2a7a4408b9d3c27cb1770233b4c46` |
| `mmproj-VisionPsy2-850M-q8.gguf` | 113,564,288 | `fb80f1cd24bc14b359cc19e5507bcd27b002b52bf82efe9e2810fed435cbc5d8` |

The desktop app resolves model files in this order: `AURA_MODEL_PATH` /
`AURA_MMPROJ_PATH` env overrides → persistent `<userData>/models` cache
(downloaded once in-app with SHA-256 verification) → legacy
`resources/models/` fallback → development `.models/` folders. Packaged
installers do not embed the ~550 MB model, so app updates never re-download or
re-bundle it; development and evaluation scripts still use `.models/`. Mobile
uses the SDK registry constants (`registry://hf/qvac/VisionPsy2-850M-GGUF/...`),
cached by QVAC under persistent app documents on first use.

**Fallback model policy.** `VisionPsy2-850M` is always the default. AURA never
silently switches models. To evaluate the smaller variant explicitly, set
`AURA_MODEL_ID=VisionPsy2-490M` and provide
`VisionPsy2-490M-q4_k_m-imat.gguf` / `mmproj-VisionPsy2-490M-q8.gguf` (from
<https://huggingface.co/qvac/VisionPsy2-490M-GGUF>) via `AURA_MODEL_PATH` /
`AURA_MMPROJ_PATH`. 490M was **not** benchmarked in this environment.

### 3. Configure environment (optional sync)

```bash
cp .env.example .env
```

- **Local-only use needs no `.env` values.** Sync UI shows "Sync is not
  configured in this build" and all local features work.
- For sync, create a Supabase project and fill `SUPABASE_URL`,
  `SUPABASE_ANON_KEY` (desktop) and `EXPO_PUBLIC_SUPABASE_URL`,
  `EXPO_PUBLIC_SUPABASE_ANON_KEY` (mobile), or enter the URL/anon key in the
  mobile Sync settings screen.
- **Never** put the service-role key in a client or commit `.env`. It belongs
  only in server-side tooling / the Supabase Edge Function environment. The
  placeholder in `.env.example` is ignored by client bundles and checked by the
  repository-hygiene tests.

### 4. Set up Supabase (optional, required for real sync)

```bash
supabase link --project-ref <your-project-ref>
supabase db push                       # applies supabase/migrations/0001_init.sql
supabase functions deploy delete-account
```

`0001_init.sql` creates `profiles`, `devices`, `conversations`, `messages`,
`attachments`, `handoffs`, `model_runs`, `pairing_sessions`, `device_pairings`,
enables RLS on every table with owner-only policies, creates RPCs
(`create_pairing_session`, `redeem_pairing_session`, `revoke_device`,
`update_message_content`, `delete_own_data`), and creates the private
`aura-attachments` bucket (25 MB limit, JPEG/PNG/WebP) with owner-prefix storage
policies. `seed.sql` seeds nothing except a note: create users through Supabase
Auth.

**Account deletion.** The `delete-account` Edge Function deletes the caller's
storage objects, profile and auth user using a server-side service role. It is
not wired to a client button yet; invoke it yourself with the signed-in user's
access token:

```bash
curl -X POST "https://<project-ref>.supabase.co/functions/v1/delete-account" \
  -H "Authorization: Bearer <user-access-token>"
```

In-app controls cover clearing local data, deleting individual conversations
(including cloud copies/objects when signed in), editing, and device revocation.

## Run

### Desktop

```bash
npm run dev:desktop                     # Vite dev server + Electron
# or a production build:
npm run build -w @aura/desktop
npm run start -w @aura/desktop
```

The model loads lazily on the first question or from **Load now** / Settings →
Local AI. First answers on the tested CPU-only VPS took roughly 3.5–4.2 minutes
(see [evaluation/RESULTS.md](evaluation/RESULTS.md)); the UI streams tokens and
supports Stop. Quick scan: tap the floating orb, use the tray **Quick scan**
item, or press `Ctrl+Shift+Space` (`Cmd+Shift+Space` on macOS). The small screen
chat opens without taking focus so you can keep working in other apps; type
follow-ups in its composer, drag it by the header, or press Esc/Stop to collapse
back to the orb. Closing the main window hides it to the tray.

Packaging (not executed in this environment):

```bash
npm run dist:linux -w @aura/desktop     # AppImage
npm run dist:win -w @aura/desktop       # NSIS installer (run on Windows/CI)
```

Desktop auto-update (OTA) requires a packaged installer plus a real HTTPS feed
(`latest.yml` + installer) and Windows code-signing; the placeholder feed is
not live yet. Steps are in [docs/DESKTOP_REDESIGN.md](docs/DESKTOP_REDESIGN.md)
§3. Mobile OTA remains EAS Update on the `preview` branch.

### Mobile (Expo / React Native)

```bash
npm run dev:mobile                      # Expo dev server
npm run typecheck -w @aura/mobile
cd apps/mobile && npx expo export --platform android   # JS bundle check
npm run prebuild:android -w @aura/mobile               # generates android/ native project
npm run android -w @aura/mobile                        # build + install on device/emulator
```

**Expo builds + OTA updates.** `apps/mobile/eas.json` defines `preview` (APK)
and `production` (AAB) profiles; the project is linked to EAS as
`@lintonsui/aura` (project ID in `apps/mobile/app.json`) and `expo-updates` is
wired with a Settings → **App updates (over the air)** check/reload flow. Log
in with your Expo account/token, then `npm run eas:build:preview -w @aura/mobile`
for a new native binary. Publish JS/UI-only changes with
`npm run eas:update:preview -w @aura/mobile`: it publishes the current bundle
to every compatible installed runtime in `apps/mobile/app.json`
(`expo.extra.aura.otaRuntimes`: `0.1.0`, `0.2.0`, `0.3.0` and `0.4.0` today), so
existing compatible installs receive JS/UI updates over the air without
reinstalling; the `0.4.0` APK adds the native on-screen result sheet (and keeps
the 0.3.0 orb fallback for older binaries). Native dependency changes still need
a new build + bumped app version and removing incompatible runtimes from that
list. Full guide: [docs/UPDATES.md](docs/UPDATES.md).

**Verified so far:** the **0.4.0 Screen orb on-screen result sheet EAS preview
APK build finished successfully** (build `dd11df86-81b2-40df-aebd-b1aac77121b3`,
versionCode 4, finished 2026-12-20T17:30:13Z, 208 MB arm64 APK, SHA-256
`1a9870bbd6d3f59b43ad5edafb4e83e94497e1afb307c877a3b0524c7124927a`, saved locally at
`artifacts/aura-preview-0.4.0.apk`, gitignored). `aapt2` inspection confirms
`LocalPilot Vision` 0.4.0/versionCode 4, `SYSTEM_ALERT_WINDOW`,
`FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_MEDIA_PROJECTION`,
`POST_NOTIFICATIONS`, `AuraScreenOrbService` with `foregroundServiceType`
`mediaProjection` (0x20) and `ScreenOrbActionReceiver`. The latest
**motion + History-data cleanup** JS bundle (commit `0a83061`) was **published
over the air to the `preview` branch for runtimes `0.1.0`, `0.2.0`, `0.3.0` and
`0.4.0`**:
- `0.1.0`: Android update `01a298a2-2d66-7d60-a328-abd865051dc8`
- `0.2.0`: Android update `01a298a4-9dec-75c8-ac96-191fd559c871`
- `0.3.0`: Android update `01a298a7-0b20-7fe5-b03a-b71cc2117929`
- `0.4.0`: Android update `01a298a9-744f-7b20-808d-46fda82bc92d`

The Expo Updates manifest endpoint returned HTTP 200 with matching update IDs
and app name `LocalPilot Vision` for all four runtimes. Older binaries keep
the graceful orb fallback/unavailable notice while `0.4.0` shows answers
directly over the current app. Installing the APK, granting the overlay/capture
permissions, and testing the native result sheet on a physical Android device
were not run here (no device attached). See
[Verification status](#verification-status).

### Desktop updates + one-time model cache

- **Models are no longer bundled in installers.** On a fresh packaged install
  AURA downloads VisionPsy2-850M once (~550.6 MB) into `<userData>/models`,
  verifies SHA-256, and reuses it after every app update. Welcome and
  Settings → Local AI show progress, cache folder/source, and a download/cancel
  button. Development `.models/` and env overrides still work.
- **Packaged builds auto-update** via `electron-updater`: Settings → General →
  **App updates (over the air)** checks your HTTPS feed (`latest.yml` +
  installer), downloads, and restarts/installs while keeping userData and the
  model cache. Configure `AURA_UPDATE_URL` or replace the placeholder
  `build.publish` URL in `apps/desktop/package.json`; set
  `AURA_AUTO_UPDATE_CHECK=0` to skip launch checks. Full guide:
  [docs/UPDATES.md](docs/UPDATES.md).

### Test, verify, evaluate, smoke

```bash
npm run lint
npm run typecheck
npm run test
npm run build
npm run verify                          # lint + typecheck + test + build

npm run evaluate                        # real 3-case QVAC evaluation (~12 min CPU)
npm run evaluate -- --dry-run           # print resolved model/prompts, no inference
npm run evaluate -- --case B            # run one case

npm run smoke:desktop                   # requires: npm run build; uses xvfb-run on headless Linux
```

`smoke:desktop` launches the built Electron app, checks renderer isolation,
preload API surface, local model config, session non-persistence without OS
keychain, IPC error envelopes/allowlists, safe note action, real screen
capture/cache reuse, the floating orb window + shortcut/tray state, the real
orb-click → floating popup → Escape-collapse flow, cancelled-quick-scan cleanup,
store/History/result views, Link phone, Settings diagnostics, dark/light theme
sync to the popup, close-to-tray orb return, and writes screenshots +
`evaluation/outputs/desktop-smoke.json`.

## Evaluation summary

Start with **[RESULTS.md](RESULTS.md)** for the short hackathon-facing summary
and see **[evaluation/RESULTS.md](evaluation/RESULTS.md)** for all required fields
(case IDs, synthetic image provenance/permission, device, model/runtime, exact
prompts, original outputs, expected answers, final app output, human
corrections, inference times, uncertainty handling, improvements) and metrics.
Key real measurements from the committed runner on Linux x64 CPU-only:

- 3/3 cases produced local answers; 9 pass / 1 partial / 1 fail on the
  expected-answer rubric; **2 of 3** needed human correction.
- Median inference time **247.3 s**; model load **18.3 s**; **98–119** generated
  tokens per case at 0.63–0.72 tok/s.
- **2** unsupported/overstated statements across the 3 responses; no invented
  numbers, dates, codes, or names.
- Sync completion rate and failed handoff count: **N/A** (not measured live; no
  live Supabase/second device in this environment).

## Verification status

| Area | Status | Evidence |
| --- | --- | --- |
| Real local VisionPsy2-850M inference | **Verified on Linux x64 CPU** | `evaluation/outputs/qvac-eval.json`, `RESULTS.md` |
| Shared schemas, core logic, safety/consent, sync merge/outbox, QVAC provider adapter, Supabase SQL/RLS invariants, desktop UI and app flows | **Verified by automated tests** | `npm run test` (Vitest) |
| Desktop production build | **Verified (Vite + esbuild)** | `npm run build` |
| Daylights Optics redesign (Android + desktop source) | **Implemented + verified locally** | Boards/kit `design/daylights-optics/`; spec `docs/DESIGN_SYSTEM.md`; `npm run verify` (lint, typecheck, 19 files / 144 tests, build); Android JS export with 8 bundled fonts; Electron Xvfb smoke 19/19; launch film 24.8 s |
| App UI Studio — editable Android + desktop app UI canvas | **Verified in browser + production build** | 13 app screens (6 Android / 7 desktop); Android Home/Chat/History/Settings mirror the uploaded LocalPilot Vision Home dark 360×760 project; Playwright: inline edits, hide/restore, preview, PNG/JSON/brief, zero console errors; `tests/app-ui-studio.test.ts` (6); screenshots `docs/ui-audit/app-ui-studio/` |
| Mobile dark instrument app UI (LocalPilot Vision Home) | **Verified locally + preview OTA published** | Dark Photo scanner / Chat / History / Settings Android UI; `npm run verify` (19 files / 144 tests); RN Web harness 9 states zero errors (`docs/ui-audit/mobile-dark/`); `npx expo export --platform android` 1,159 modules + 9 assets; preview OTA to runtimes `0.1.0`–`0.4.0` (`0.1.0` `01a2c338-5eda-73bd-a662-35c0cdd33b13`; `0.2.0` `01a2c33d-0380-7d07-b8db-3612df7bfacc`; `0.3.0` `01a2c342-3a75-7121-b031-dba28568d129`; `0.4.0` `01a2c346-0e26-7f32-8100-31312c8d38c0`), all manifests HTTP 200, record `evaluation/outputs/mobile-ota-dark-home.json`; native Kotlin overlay palette source-only until next APK build |
| Mobile scan-flow + speed fixes (fresh capture, preview sheet, no Edit, fast replies) | **Verified locally + preview OTA published** | Capture-first creates a fresh session after picking the image; stale orb open-session events cannot redirect to old chats; draft/chat images open a full-screen Photo preview; Edit action removed. Eager model preload, Android GPU (Vulkan/OpenCL + openclCacheDir) with CPU fallback, 4 threads, image tokens 512→96, predict 160→48, context 4096→2048, compact prompts; CPU benchmark case A 247.3 s → 23.6 s (10.5×), first token 92.3 s → 13.6 s (6.8×); `npm run verify` 19 files / 144 tests; OTA to 0.1.0–0.4.0 (`0.1.0` `01a2c3c0-5d93-7555-885b-a4ce002ec10d`; `0.2.0` `01a2c3c4-9090-7d24-a78e-6adc66c59b25`; `0.3.0` `01a2c3c9-3843-758e-a321-c31215f7468c`; `0.4.0` `01a2c3cd-db7d-72ca-aac2-555ddeef2a8e`), all manifests HTTP 200, record `evaluation/outputs/mobile-ota-speed-fix.json` |
| Mobile chat keyboard + photo-source fixes | **Verified locally + preview OTA published** | Android 15+ edge-to-edge keyboard inset lifts the Chat composer above the IME (and Devices form); keyboard open scrolls to newest message; Chat **+** opens an **Add a photo** sheet with **Take photo** (camera) and **Choose from library** (upload). `npm run verify` 19 files / 144 tests; RN Web sheet screenshot `docs/ui-audit/mobile-dark/chat-add-photo.png`; OTA to 0.1.0–0.4.0 (`0.1.0` `01a2c45f-a097-7a15-9db9-47b47a88ed52`; `0.2.0` `01a2c463-e9d7-710e-9400-a4991f732c26`; `0.3.0` `01a2c468-5452-79c0-82e9-aca5dc5afe1d`; `0.4.0` `01a2c46c-9246-7227-9b27-17c958ec5373`), all manifests HTTP 200, record `evaluation/outputs/mobile-ota-keyboard-fix.json` |
| Desktop quick-scan orb, screen chat + Home dark workspace | **Verified on Linux under Xvfb — 22/22 smoke checks; tests 19 files / 144 tests** | `docs/DESKTOP_REDESIGN.md`, `evaluation/outputs/desktop-{control,result,intake,preview,history,history-empty,activity,orb,popup,settings,night}.png`, `tests/desktop-quick.test.tsx`, `tests/desktop-app.test.tsx`, `tests/desktop-control-centre.test.tsx`, `tests/desktop-speed.test.ts`, `tests/screen-diff.test.ts` |
| Desktop Electron launch, renderer/IPC/store/diagnostics/quick-scan smoke | **Verified on Linux under Xvfb — 19/19 checks** | `evaluation/outputs/desktop-smoke.json`, Daylight + Night Optics screenshots; Windows-native tray/transparency/hotkey pending hardware |
| Model cache manager (one-time download, SHA-256, reuse across updates) | **Verified by unit tests** | `tests/model-manager.test.ts` |
| Desktop auto-update feed (packaged feed download/install) | **Not verified here** — needs hosted feed/code-signing/Windows host | mechanism + docs in `docs/UPDATES.md`; dev smoke verifies disabled state |
| Mobile TypeScript typecheck | **Verified** | `npm run typecheck -w @aura/mobile` |
| Android JS bundle export | **Verified** (Expo export) | `npx expo export --platform android` log (see `docs/TEST_PROTOCOL.md`) |
| Android preview APK via EAS Build (cloud) | **Verified — build finished (0.4.0 on-screen result sheet release)** | Latest: build `dd11df86-81b2-40df-aebd-b1aac77121b3`, versionCode 4, `artifacts/aura-preview-0.4.0.apk` (208 MB; SHA-256 `1a9870bb…927a`), APK manifest inspected with `aapt2`. Earlier 0.3.0 `6feebb7d-159a-4497-a510-65c8468cffde`, 0.2.0 and 0.1.0 builds also FINISHED. |
| Local Android native module compile | **Verified — Gradle BUILD SUCCESSFUL (0.4.0)** | `./gradlew :aura-screen-orb:compileDebugKotlin` passed locally for the `ResultOverlayView`/overlay bridge (one deprecation warning); earlier `:app:processDebugMainManifest` confirmed merged overlay/foreground/media-projection permissions + `AuraScreenOrbService` |
| Desktop tray helper — Setup-only, capture bar, snip, waiting panel, main-process model cache (release `desktop-v0.2.0`) | **Verified locally + GitHub release published** | Replaced dashboard flow with Setup & settings + tray helper (`helper-assistant.ts`, `SetupApp.tsx`, `CaptureBar`/`WindowPicker`/`SnipOverlay`/`AnswerPanel`, `helper.css`); capture bar → waiting panel creates nothing until asked; frozen-screen DPR-cropped snip; recent scans in tray; optional orb off; persistent main-process model worker preloaded once, resolved GPU/CPU backend cached in `userData/backend.json`; `npm run lint`, `typecheck`, **20 files / 150 tests**, `build`, Electron Xvfb smoke **13/13**, real-model main-process run answered + persisted + cached backend; screenshots `evaluation/outputs/helper-*.png`; record `evaluation/outputs/desktop-release-0.2.0.json` |
| Desktop supplied design project (release `desktop-v0.1.3`) | **Verified locally + GitHub release published** | Applied user-uploaded desktop artboards (Home, capture intake, chat result, History, Activity, four-card Settings, dialogs, Screen orb + screen chat) via `apps/desktop/src/design-v2.css`, `SettingsPage.tsx`, restructured components; removed duplicate topbar/breadcrumb/Link phone/Quick scan, old rail clutter, split History pane, on-demand follow-up trigger, Edit UI and Light/Dark switch. `npm run verify` 19 files / 144 tests; Electron Xvfb smoke 21/21; screenshots refreshed `desktop-{control,intake,preview,history,history-empty,result,activity,settings,night,popup,orb}.png`; GitHub Actions run `52719640648` success, release `desktop-v0.1.3` assets Windows 282,714,133 bytes / Linux 351,137,749 bytes; record `evaluation/outputs/desktop-release-0.1.3.json` |
| Desktop Home dark design + faster replies (release `desktop-v0.1.2`) | **Verified locally + GitHub release published** | Same Home dark palette/rules on all desktop surfaces; single forced dark theme with legacy migration; Edit button removed (Copy / Save note only); full-size photo preview; compact desktop budget (ctx 2048, image 96, predict 48, 4 threads, 300 s), GPU default with CPU fallback, compact prompt + 25-word replies, 2/1200 history and eager preload; `npm run verify` 19 files / 144 tests; Electron Xvfb smoke 22/22; local benchmark old config >600 s timeout vs 35.0 s new (≥17.1×); Windows workflow build 4m01s + Linux 1m36s + release publish ok; assets Windows 282.7 MB / Linux 351.1 MB; record `evaluation/outputs/desktop-release-0.1.2.json` and `desktop-speed-benchmark.json`; screenshots `desktop-{control,intake,preview,history,history-empty,result,activity,settings,night,popup,orb}.png` |
| Mobile OTA publish via EAS Update | **Verified — latest chat keyboard + photo-source fix published to `preview` for all four runtimes** | Latest record `evaluation/outputs/mobile-ota-keyboard-fix.json` (30 Dec 2026: `0.1.0` `01a2c45f-a097-7a15-9db9-47b47a88ed52`; `0.2.0` `01a2c463-e9d7-710e-9400-a4991f732c26`; `0.3.0` `01a2c468-5452-79c0-82e9-aca5dc5afe1d`; `0.4.0` `01a2c46c-9246-7227-9b27-17c958ec5373`). Previous (Daylights Optics, 28 Dec 2026): runtime `0.1.0` `01a2bc28-baa3-782b-a01a-d293be6b1e17`; `0.2.0` `01a2bc2f-4b03-7700-8673-c8f152b58ef3`; `0.3.0` `01a2bc35-84b6-7ad2-b36a-d86802ecbe8c`; `0.4.0` `01a2bc3b-0f13-7027-9512-05b80390c9f7`; Expo manifests HTTP 200 for all four with 8 bundled font assets; details `evaluation/outputs/mobile-ota-daylights.json`; on-device fetch pending your phone test. Previous: commit `0a83061` (`01a298a2-…` / `01a298a4-…` / `01a298a7-…` / `01a298a9-…`). |
| Mobile OTA compatibility (`0.1.0`–`0.3.0` receive compatible JS) | **Verified publishing + manifest serving** | Optional safe-area adapter + optional Screen orb native-module lookup/`overlayResultSupported` guard (`src/services/screen-orb.ts`), OTA publisher (`eas:update:preview`), `tests/mobile-ota.test.ts`, `tests/mobile-screen-orb.test.ts`; 0.3.0 falls back to opening the app, 0.1.0/0.2.0 show “Not available in this build” |
| Android floating Screen orb + on-screen answer sheet | **Verified by Gradle compile, tests + 18 RN Web renders; on-device pending** | `docs/SCREEN_ORB.md`, `docs/ui-audit/mobile-orb2/` (18 screens/interactions at 390×844 @2x), `tests/mobile-screen-orb.test.ts` (9), `tests/mobile-design-system.test.ts`; needs the 0.4.0 APK and pending physical overlay/popup/drag/background-inference test |
| Mobile capture-first companion (Assistant/History/Settings, structured session cards, follow-up sheet, direct desktop scanner) | **Verified by typecheck/lint/tests + RN Web renders** | `docs/MOBILE_COMPANION.md`, `docs/ui-audit/mobile-control/` (8 screens at 390×844 @2x), `tests/mobile-design-system.test.ts`, `tests/mobile-ux.test.ts`; native device visual pass pending |
| Mobile UI/UX audit + everyday-user simplification | **Verified by tests + RN Web renders** | `docs/UI_AUDIT.md`, `docs/ui-audit/`, `docs/ui-audit/simplified/`, `tests/mobile-design-system.test.ts` (9), `tests/mobile-ux.test.ts` (4); native device visual/timing pass pending |
| Install / launch / on-device inference on physical Android | **Not verified** — no Android device attached | manual protocol in `docs/TEST_PROTOCOL.md` §7 |
| Windows installer build / launch | **Not verified** — no Windows host/GPU in environment | — |
| Live Supabase sync, pairing, handoff, revocation, account deletion | **Not verified** — no project credentials/second device | static SQL + unit tests only |

## Documentation

- [docs/APP_UI_STUDIO.md](docs/APP_UI_STUDIO.md) — editable Android + desktop App UI Studio: app screens, inline copy, components, previews, PNG + JSON handoff
- [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md) — Daylights Optics identity, tokens, components, motion, voice and marketing kit
- [design/daylights-optics/README.md](design/daylights-optics/README.md) — boards, icon/mark assets, marketing stills, launch copy and HyperFrames launch film
- [docs/HACKATHON.md](docs/HACKATHON.md) — VisionPsy Hackathon track alignment, judging map, demo script, submission checklist
- [docs/SCREEN_ORB.md](docs/SCREEN_ORB.md) — Android floating Screen orb + MediaProjection capture, permissions, rendered setup/result screens and phone checklist
- [docs/MOBILE_COMPANION.md](docs/MOBILE_COMPANION.md) — capture-first mobile companion redesign, structured session cards, follow-up sheet and RN Web renders
- [docs/DESKTOP_REDESIGN.md](docs/DESKTOP_REDESIGN.md) — LocalPilot Vision desktop quick-scan orb, non-focus-stealing multi-turn screen chat, open cardless Assistant, screen-awareness cache, OTA release path and verification
- [docs/UI_AUDIT.md](docs/UI_AUDIT.md) — mobile UI/UX audit, monochrome design system, before/after screenshots, motion and accessibility
- [docs/UPDATES.md](docs/UPDATES.md) — Expo/EAS builds, mobile OTA, PC auto-update, and persistent model cache
- [RESULTS.md](RESULTS.md) — short hackathon results summary; full report in [evaluation/RESULTS.md](evaluation/RESULTS.md)
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — system components and data flow
- [docs/DECISIONS.md](docs/DECISIONS.md) — technical decisions and trade-offs
- [docs/AI_PIPELINE.md](docs/AI_PIPELINE.md) — QVAC provider, prompts, history, errors, evaluation
- [docs/SECURITY.md](docs/SECURITY.md) — trust model, RLS, token storage, consent, safe actions
- [docs/TEST_PROTOCOL.md](docs/TEST_PROTOCOL.md) — what was tested, exact commands/results, gaps
- [docs/POST_HACKATHON.md](docs/POST_HACKATHON.md) — next steps
- [evaluation/RESULTS.md](evaluation/RESULTS.md) — real evaluation
- [NOTICE.md](NOTICE.md) and [LICENSE](LICENSE) — licence and attribution

## Licence and attribution

AURA is released under the Apache License 2.0 (see [LICENSE](LICENSE)).
Third-party models and libraries retain their own licences; see
[NOTICE.md](NOTICE.md).
