# LocalPilot Vision

**One desktop-resident visual AI assistant, linked to your phone.** LocalPilot Vision (the repository uses `AURA` / `@aura` internally for stable data paths and packages) is a local-first
visual assistant built for the **[VisionPsy Hackathon: Build Agents That See](https://dorahacks.io/hackathon/visionpsy/detail)**
(Tether, online 11–17 January 2027) — **Track 01 · Everyday apps**. It runs
**QVAC VisionPsy2-850M** locally for image understanding, document reading, and
screenshot help, and carries a conversation — with explicit consent over images
— between Android and Windows/Linux desktop.

Submission alignment, the ready-to-paste project blurb, a two-minute demo
storyboard, and remaining user actions (public repo link + demo video upload)
are in **[docs/HACKATHON.md](docs/HACKATHON.md)** and the short
**[RESULTS.md](RESULTS.md)**.

## Download the desktop app

**GitHub repository:** <https://github.com/bolajiev/localpilot-vision>  
**Desktop release `desktop-v0.1.1` (slim build):** <https://github.com/bolajiev/localpilot-vision/releases/tag/desktop-v0.1.1>  
**Size:** Windows installer **282 MB** (was 792 MB), Linux AppImage **351 MB** (was 1.02 GB) — a ~64% reduction.

- **Windows x64 installer (unsigned preview):** [LocalPilot-Vision-0.1.1-Setup.exe](https://github.com/bolajiev/localpilot-vision/releases/download/desktop-v0.1.1/LocalPilot-Vision-0.1.1-Setup.exe) — 282 MB. Windows SmartScreen may warn because it is not code-signed; choose **More info → Run anyway** if you trust this build.
- **Linux x64 AppImage:** [LocalPilot-Vision-0.1.1-linux-x86_64.AppImage](https://github.com/bolajiev/localpilot-vision/releases/download/desktop-v0.1.1/LocalPilot-Vision-0.1.1-linux-x86_64.AppImage) — 351 MB; `chmod +x` and run.

The AI model is **not bundled**: on first run, download the pinned VisionPsy2-850M model (about 550 MB) from **Settings → Local AI** or the **Local model** row (or set `AURA_MODEL_PATH` / `AURA_MMPROJ_PATH`). It is cached under the local app data `models` folder and reused across updates. Full first-run notes are in [`.github/DESKTOP_RELEASE_NOTES.md`](.github/DESKTOP_RELEASE_NOTES.md). Windows runtime behavior is not tested on a Windows host in this environment.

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
- **Mobile capture-first companion** — the phone app is no longer laid out as
  chat: bottom tabs are Assistant / History / Settings; Assistant is a capture
  workspace with Take photo / Choose image, capture type (Photo / Document /
  Screen), Desktop link card and recent result cards; sessions are structured
  Evidence → Instruction → Result cards with a live processing card and Stop;
  follow-ups open a bottom-sheet instruction form instead of a persistent
  composer; History shows thumbnails + result snippets. Desktop linking opens
  the QR scanner directly for signed-in configured devices. See
  [docs/MOBILE_COMPANION.md](docs/MOBILE_COMPANION.md).
- **Android Screen orb + on-screen answer sheet** — a real floating
  Shazam-style bubble over other apps: allow **Display over other apps** and
  screen capture once, leave LocalPilot Vision, then tap the draggable
  monochrome orb while viewing any app. **The answer pops up right over that
  app** in a native bottom sheet (no switching back to LocalPilot): real
  `Reading this screen` / model-loading state, streamed local VisionPsy2
  answer, **Copy**, **Open in LocalPilot**, and **drag down or tap the chevron
  to close** (Shazam-style). The sheet is one open monochrome surface, not a
  chat/card stack. Every scan is saved to **History**. Setup, status and
  **Turn off** live in **Assistant / Settings → Screen orb** and the
  persistent notification. This requires the `0.4.0` APK (new native result
  overlay); `0.3.0` falls back to opening the app, and older binaries show an
  honest unavailable notice. See [docs/SCREEN_ORB.md](docs/SCREEN_ORB.md).
- **Desktop quick-scan orb + non-focus-stealing screen chat** — the Electron
  app now matches the phone's quick-scan idea on the PC. A tiny draggable,
  always-on-top **floating orb** sits over other apps (with a tray menu and
  global `Ctrl+Shift+Space` shortcut). Tap it and a small **screen chat** opens
  beside it over the current app: real `Reading this screen` / model-loading
  state, streamed local VisionPsy2 answer, **Copy**, **Open in app**, real
  errors/retry, and Esc/Stop collapse back to the orb. It is a multi-turn chat
  that opens with `showInactive` and never steals keyboard focus while you keep
  working in other apps; the composer stays ready to send follow-ups (and lets
  you draft the next question while the current answer streams), prior turns
  stay visible, the header drags the panel with remembered position, a captured
  thumbnail shows the source, and **Scan screen again** starts a fresh capture.
  Scans are saved to History as `Screen scan` sessions; closing the main window
  keeps the app in the tray. The main window is now an open, cardless workspace:
  slim navigation rail, `What do you see?` home with one large Quick scan
  circle and quiet screen-orb/phone/local-model rows, a preview-first capture
  intake without a permanent composer, an editorial session/result view, an
  open History list and a hairline Activity feed. No visible `Understand / Read
  / Work` tags or boxed chat dashboard; the 16×16 screen-diff cache, persistent
  model cache, sync/handoff and safe actions are preserved. Desktop OTA uses an
  `electron-updater` HTTPS feed + signed installer (not live yet — see
  [docs/DESKTOP_REDESIGN.md](docs/DESKTOP_REDESIGN.md) §3).
- **Polished, everyday-user UI** — black-and-white design system shared by
  desktop and mobile: a single mobile token file (type ramp, 4-pt spacing,
  radii, layout, motion, elevation), Ionicons throughout, grouped lists instead
  of card stacks, shared bottom-sheet system with safe-area insets, native
  Switch and interaction states. The phone app is a capture-first companion,
  not a chat client: **Assistant / History / Settings** bottom bar, an open
  editorial Assistant (big circular **Take photo**, quiet library action,
  borderless Screen orb / Desktop link rows — **no Recent results** and **no
  Photo/Document/Screen tags**), a cardless open-result session view (no
  chat bubbles, no boxed Instruction/Result cards, quiet actions and a
  follow-up bottom sheet), and an open **History** list. It keeps
  plain-language labels, concise answers (≤60 words) and the compact mobile
  speed budget (`512` vision tokens, `160` max new tokens). See
  [docs/MOBILE_COMPANION.md](docs/MOBILE_COMPANION.md),
  [docs/SCREEN_ORB.md](docs/SCREEN_ORB.md),
  [docs/UI_AUDIT.md](docs/UI_AUDIT.md) and
  [docs/DESKTOP_REDESIGN.md](docs/DESKTOP_REDESIGN.md).

## Repository layout

```text
aura/
├── apps/
│   ├── desktop/        Electron + React + Vite desktop client (Windows/Linux/macOS)
│   └── mobile/         Expo + React Native mobile client (Android first)
├── packages/
│   ├── schemas/        Shared Zod schemas + inferred TypeScript types
│   ├── core/           Prompts, presets, conversation/message rules, consent, safety, errors
│   ├── ai/             VisionProvider interface, QVAC VisionPsy2 provider, VisionService, model catalog
│   ├── sync/           Sync envelopes, conflict merge, outbox, Supabase client/service
│   └── ui-tokens/      Shared monochrome black-and-white design tokens (dark + light)
├── supabase/
│   ├── migrations/     Postgres tables, RLS, pairing/edit/delete RPCs, private storage bucket
│   ├── seed.sql        No demo secrets/accounts
│   └── functions/      delete-account Edge Function (service role stays server-side)
├── evaluation/         Synthetic cases, real model outputs, RESULTS.md, artifacts
├── scripts/            run-evaluation.ts, desktop-smoke.mjs, generate-eval-images.py
├── tests/              Vitest + Testing Library suite
├── docs/               HACKATHON, ARCHITECTURE, DECISIONS, AI_PIPELINE, SECURITY, TEST_PROTOCOL, POST_HACKATHON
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
| Desktop quick-scan orb, non-focus-stealing screen chat + open cardless Assistant/History/Activity | **Verified on Linux under Xvfb — 19/19 smoke checks; tests 17 files / 130 tests** | `docs/DESKTOP_REDESIGN.md`, `evaluation/outputs/desktop-{control,result,history,orb,popup,settings,light}.png`, `tests/desktop-quick.test.tsx`, `tests/desktop-app.test.tsx`, `tests/desktop-control-centre.test.tsx`, `tests/screen-diff.test.ts` |
| Desktop Electron launch, renderer/IPC/store/diagnostics/quick-scan smoke | **Verified on Linux under Xvfb — 19/19 checks** | `evaluation/outputs/desktop-smoke.json`, dark + light screenshots; Windows-native tray/transparency/hotkey pending hardware |
| Model cache manager (one-time download, SHA-256, reuse across updates) | **Verified by unit tests** | `tests/model-manager.test.ts` |
| Desktop auto-update feed (packaged feed download/install) | **Not verified here** — needs hosted feed/code-signing/Windows host | mechanism + docs in `docs/UPDATES.md`; dev smoke verifies disabled state |
| Mobile TypeScript typecheck | **Verified** | `npm run typecheck -w @aura/mobile` |
| Android JS bundle export | **Verified** (Expo export) | `npx expo export --platform android` log (see `docs/TEST_PROTOCOL.md`) |
| Android preview APK via EAS Build (cloud) | **Verified — build finished (0.4.0 on-screen result sheet release)** | Latest: build `dd11df86-81b2-40df-aebd-b1aac77121b3`, versionCode 4, `artifacts/aura-preview-0.4.0.apk` (208 MB; SHA-256 `1a9870bb…927a`), APK manifest inspected with `aapt2`. Earlier 0.3.0 `6feebb7d-159a-4497-a510-65c8468cffde`, 0.2.0 and 0.1.0 builds also FINISHED. |
| Local Android native module compile | **Verified — Gradle BUILD SUCCESSFUL (0.4.0)** | `./gradlew :aura-screen-orb:compileDebugKotlin` passed locally for the `ResultOverlayView`/overlay bridge (one deprecation warning); earlier `:app:processDebugMainManifest` confirmed merged overlay/foreground/media-projection permissions + `AuraScreenOrbService` |
| Mobile OTA publish via EAS Update | **Verified — published to `preview` for all four runtimes** | Latest (motion + History cleanup, commit `0a83061`): runtime `0.1.0` update `01a298a2-2d66-7d60-a328-abd865051dc8`; runtime `0.2.0` update `01a298a4-9dec-75c8-ac96-191fd559c871`; runtime `0.3.0` update `01a298a7-0b20-7fe5-b03a-b71cc2117929`; runtime `0.4.0` update `01a298a9-744f-7b20-808d-46fda82bc92d`; Expo manifest verified HTTP 200 for all four; on-device fetch pending |
| Mobile OTA compatibility (`0.1.0`–`0.3.0` receive compatible JS) | **Verified publishing + manifest serving** | Optional safe-area adapter + optional Screen orb native-module lookup/`overlayResultSupported` guard (`src/services/screen-orb.ts`), OTA publisher (`eas:update:preview`), `tests/mobile-ota.test.ts`, `tests/mobile-screen-orb.test.ts`; 0.3.0 falls back to opening the app, 0.1.0/0.2.0 show “Not available in this build” |
| Android floating Screen orb + on-screen answer sheet | **Verified by Gradle compile, tests + 18 RN Web renders; on-device pending** | `docs/SCREEN_ORB.md`, `docs/ui-audit/mobile-orb2/` (18 screens/interactions at 390×844 @2x), `tests/mobile-screen-orb.test.ts` (9), `tests/mobile-design-system.test.ts`; needs the 0.4.0 APK and pending physical overlay/popup/drag/background-inference test |
| Mobile capture-first companion (Assistant/History/Settings, structured session cards, follow-up sheet, direct desktop scanner) | **Verified by typecheck/lint/tests + RN Web renders** | `docs/MOBILE_COMPANION.md`, `docs/ui-audit/mobile-control/` (8 screens at 390×844 @2x), `tests/mobile-design-system.test.ts`, `tests/mobile-ux.test.ts`; native device visual pass pending |
| Mobile UI/UX audit + everyday-user simplification | **Verified by tests + RN Web renders** | `docs/UI_AUDIT.md`, `docs/ui-audit/`, `docs/ui-audit/simplified/`, `tests/mobile-design-system.test.ts` (9), `tests/mobile-ux.test.ts` (4); native device visual/timing pass pending |
| Install / launch / on-device inference on physical Android | **Not verified** — no Android device attached | manual protocol in `docs/TEST_PROTOCOL.md` §7 |
| Windows installer build / launch | **Not verified** — no Windows host/GPU in environment | — |
| Live Supabase sync, pairing, handoff, revocation, account deletion | **Not verified** — no project credentials/second device | static SQL + unit tests only |

## Documentation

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
