# Architecture

AURA is one product with two clients (Expo/React Native mobile, Electron/React
desktop) over one shared TypeScript core and one optional Supabase sync layer.
Image understanding always runs locally through QVAC; Supabase carries only
conversation text/metadata and explicitly shared attachments.

```text
Android (Expo)            Windows / Linux / macOS (Electron)
┌──────────────────┐      ┌────────────────────────────────────┐
│ React Native UI  │      │ Renderer (React, contextIsolation) │
│ useAuraMobile    │      │        │ window.aura (preload)      │
│ VisionService    │      │        ▼ IPC (validated)            │
│ QvacVisionProvider│     │ Main process: VisionEngine (QVAC), │
└────────┬─────────┘      │ LocalStore, SessionStore, files,   │
         │                │ capture, safe actions              │
         │                └──────────────────┬─────────────────┘
         └───────────────┬──────────────────┘
                         ▼
        packages/{schemas,core,ai,sync,ui-tokens}
                         │  optional (text + explicit images only)
                         ▼
                  Supabase (Auth, Postgres + RLS, Storage, Edge Function)
```

## Repository components

| Path | Responsibility |
| --- | --- |
| `packages/schemas` | Single source of truth for shared Zod schemas and types: IDs, capability presets, conversations, messages, attachments, devices, handoffs, pairing payloads, sync envelopes, analysis/extraction results, error shapes. `LOCAL_USER_ID` is the local-only owner id before sign-in. |
| `packages/core` | Versioned prompts (`understand.v1`, `read.v1`, `work.v1`) and capability metadata; conversation/message creation, title derivation, human edit rule (`editMessage` preserves `originalContent`), history bounding; attachment validation and explicit-share consent assertion; structured extraction parsing; safe-action policy; `AuraError` + `toAuraError`/`isAuraError`; suggested-command policy helper lives in the desktop renderer (`apps/desktop/src/lib/format.ts`). |
| `packages/ai` | `VisionProvider` interface (`initialize`, `isReady`, `analyze`, `dispose`), model catalog (`VisionPsy2-850M` primary, `VisionPsy2-490M` explicit fallback, `@qvac/sdk@0.27.0`), `QvacVisionProvider` (real SDK adapter), `VisionService` (lazy load lifecycle, prompt composition, status events, error normalization, cancellation). |
| `packages/sync` | `createSyncEnvelope` (strips local URIs/bytes), `mergeMessages`/`mergeConversation` conflict rules, `SyncOutbox` retry queue, `SupabaseSyncService` wrappers for auth, devices, pairing RPCs, conversation upsert/pull, consent-gated attachment upload, 60-second signed URLs, handoffs, model runs, deletion, polling fallback. |
| `packages/ui-tokens` | Daylights Optics tokens: paper/ink, signal orange (capture), cobalt (answers/local), night variants; `--lp-*` primitives with legacy `--aura-*` semantic aliases, bundled font stacks and JS colors. |
| `apps/desktop` | Electron main + preload + React renderer. Main owns QVAC inference, local JSON store, token storage, path allowlists, screen capture, and safe actions. |
| `apps/mobile` | Expo app: Daylights viewfinder home, observation-sheet sessions, contact-sheet History, instrument Settings, devices/handoff inbox; local file store + SecureStore; local QVAC provider; bundled Bricolage Grotesque + Instrument Sans via expo-font; camera/library picking; QR pairing scanner. |
| `supabase` | Migration with tables, RLS, RPCs and private bucket/storage policies; seed note; `delete-account` Edge Function. |
| `evaluation`, `scripts` | Synthetic cases, real model results, reproducible evaluation runner, Xvfb Electron smoke, image generator. |

## Shared AI pipeline

`QvacVisionProvider` (in `packages/ai/src/qvac/qvac-provider.ts`) is the only
module that talks to `@qvac/sdk`. It loads the local model lazily
(`loadModel`, `llamacpp-completion`), builds a `history` array where prior text
turns come first and the current user turn carries `{type: 'media', path}` items
plus the composed prompt text, streams `contentDelta` events to `onToken`, and
records runtime metadata. `VisionService` wraps the provider for both clients:
it composes versioned preset prompts with the user question, manages
ready/loading/inferring/error status, maps errors to shared `AuraError` codes,
and keeps cancellation as a first-class state. Details are in
[AI_PIPELINE.md](AI_PIPELINE.md).

## Desktop architecture

**Process split.** The renderer has `contextIsolation: true`, `nodeIntegration:
false`, `sandbox: true`, `webSecurity: true`, a strict CSP (no inline scripts, no
frames/webviews, navigation denied, new windows denied), and can only call the
narrow `window.aura` API exposed by the preload script. The renderer never sees
SDK handles, filesystem tokens, or Node APIs.

**Main-process modules** (`apps/desktop/electron/main/`):

| Module | Responsibility |
| --- | --- |
| `index.ts` | Single-instance Electron lifecycle, 1360×880 main window (close hides to tray), tray menu, global quick-scan shortcut (`Ctrl+Shift+Space`), menu (`New Conversation`, Quick screen scan), navigation/webview blocking, broadcast to main + popup, graceful `before-quit` engine disposal with an 8 s deadline. Loads `.env` if present. |
| `config.ts` | Resolves app config: local model/projection paths supplied by `ModelManager` (env → persistent `<userData>/models` → legacy resources → dev `.models`), `AURA_MODEL_ID` (850M default, 490M explicit), device (`cpu` default, `gpu` opt-in), sync configured flag, device name/platform, OS secure-storage availability. |
| `model-manager.ts` | Resolves model files (env → persistent `<userData>/models` cache → legacy `resources/models` → dev `.models`); one-time HTTPS download with streaming progress, byte/SHA-256 verification, atomic rename, cancel; emits `models:state`. |
| `update-manager.ts` | Packaged-build desktop auto-update via `electron-updater` (`AURA_UPDATE_URL` generic feed or packaged `app-update.yml`); check/download/restart-and-install state and events (`updates:state`); disabled safely in dev. |
| `vision-engine.ts` | Owns one `QvacVisionProvider`/`VisionService`; validates analysis requests (preset, question length ≤ 4000, 1–4 image paths, ≤16 history items, path allowlist), broadcasts status/token events, supports cancel/dispose. Uses 8192 context, 1024 image max tokens, predict 640, 600 s timeout. |
| `ipc.ts` | Registers all `ipcMain.handle` channels (`app`, `vision`, `capture`, `files`, `safe`, `session`, `store`, `models`, `updates`) and wraps errors in `{__auraError, error: AuraErrorShape}` envelopes; rejects malformed inputs. |
| `store.ts` | Atomic JSON local store (`aura-store.json`, mode 0600) validated with Zod; corrupt files are quarantined (`*.corrupt-<ts>`) and recreated; attachments in `attachments/<conversationId>/`, notes in `notes/`, cleared by `clearLocalData` preserving device id. |
| `session-store.ts` | Persists Supabase session tokens with Electron `safeStorage` only when a real OS backend exists; Linux `basic_text` is treated as insecure and tokens stay memory-only (`{persisted:false}`). Files are written mode 0600. |
| `file-access.ts` | Allowlist set populated only by user picks/captures/persisted attachments; MIME sniffed from magic bytes (PNG/JPEG/WebP), 25 MB limit, filename sanitizing, temp capture cleanup; `persistCapture` copies a cached temp capture into attachments without consuming the cache frame; rejects arbitrary path reads/deletes. |
| `capture.ts` | Explicit screen/window source listing and one-shot capture to temp storage; 16×16 luminance screen-diff cache reuses cached frames; `resetCaptureCache` on clear. |
| `quick-assistant.ts` | Owns the frameless transparent orb (64×64) and screen chat (436px) windows, persisted orb/chat drag positions, `showInactive`/`acceptFirstMouse` non-focus-stealing chat display, hide-before-capture quick scan, 40 ms scan handoff guard, capture cancellation, scan-token claims + `quickScanId` inference gate, overlay state + captured-frame thumbnail context, follow-up/retry/rescan/open-in-app events, Esc/Stop collapse, and real error states. |
| `quick-overlay.ts` | Pure quick-overlay/thread reducer: loading → streaming → complete/error per turn, follow-up appends a turn, retry resets only the failed turn, top-level fields stay synced; unit-tested without Electron. |
| `store-clean.ts` | Pure prune helper that drops conversations with no messages/attachments before store save/load. |
| `electron/qvac-worker.mjs` + `scripts/package-desktop.mjs` | Slim desktop runtime: Bare worker registering only the llama.cpp completion plugin; packaging script stages the renderer/main/preload + only the `@qvac/sdk` runtime closure, prunes unused engines/foreign prebuilds/maps, and packages with `asar: false` so native sidecar binaries spawn correctly. |
| `safe-actions.ts` | Only three actions: copy text, save a markdown note inside app data (sanitized title, mode 0600), copy a single-line suggested command (no execution). Policy-checked server-side as well as in the UI. |

**Preload** (`electron/preload/index.ts`) exposes `getConfig`, `vision`,
`capture`, `files` (including `persistCapture`), `safe`, `session`, `store`,
`clearLocalData`, `onMenuNewConversation`, `quick` (orb/chat state,
scan, collapse, follow-up/retry/rescan/open-in-app, clipboard, orb + chat drag,
overlay/context events, claim/ready handshake), `models` (cache state/download/cancel), and `updates`
(OTA check/download/install). On an IPC error envelope it rejects with the plain
frozen envelope rather than a custom Error, because Electron's `contextBridge`
does not preserve custom Error properties; `getErrorInfo()` in the renderer
decodes it into `{message (user-facing), code, retryable}`.

**Renderer** (`apps/desktop/src/`): `App.tsx` orchestrates local store state,
conversation/draft state, streaming tokens, retryable run errors, safe-action
confirmation, sharing/handoff dialogs, capture modal, sync auth, and settings.
Components include accessible focus-trapped `Modal`/`ConfirmDialog` primitives,
`ControlRail` (Assistant/History/Activity + quiet phone/inbox/settings rows),
`ControlCentre` (open Assistant home, capture intake, session view),
`SessionView` (cardless instruction/answer, streaming state, on-demand
follow-up form), `MessageItem` (open answer typography, original/edit toggle,
copy/save note/suggested command, attachment sharing/download), `HistoryView`,
`ActivityFeed`, `OrbSurface`, `QuickPopup` (small screen chat: multi-turn
thread, always-ready follow-up composer, header drag, captured thumbnail,
rescan/Stop/Esc, Copy/Open in app), `CaptureModal`, `PairDeviceModal`,
`HandoffDialog`, `HandoffInboxModal`, `AuthForm`, `SettingsModal`, `Toasts`
and CSS-only motion helpers. The renderer entry selects `?surface=orb`,
`?surface=popup` or the main `App` from the same bundle. Old `Sidebar`,
`Welcome`, `ChatWorkspace`, `Composer` and `ContextPanels` were removed.

**Local image flow.** Pick/capture/paste → temp or authorized path → preview
shown with explicit "nothing is sent until you press Send" note → on send,
persisted under `attachments/<conversationId>/` with mode 0600, image metadata
saved to local store, message created with the local path passed to
`vision.analyze` over IPC. Answers are saved as `content` and
`originalContent`; edits update `content` + `editedAt` and sync via
`update_message_content` with a timestamp guard. Runs (success/failure, model,
runtime, device, duration, error code) are stored in `runs` for Diagnostics.

**Build.** Vite builds the renderer (`dist/`, sourcemaps, `base: './'`);
`scripts/build-electron.mjs` bundles main (ESM `.mjs`) and preload (CJS `.cjs`)
with esbuild, externalizing `electron` and `@qvac/sdk`. `electron-builder`
config targets NSIS (Windows) and AppImage (Linux) with a generic auto-update
publish feed (placeholder URL overridable by `AURA_UPDATE_URL`). Model GGUF files
are intentionally **not** bundled: `ModelManager` downloads them once into
`<userData>/models` with SHA-256 verification. `@qvac`/bare native modules are
unpacked from asar. `electron-updater` is bundled into the main process bundle.

## Mobile architecture

- **Navigation** is lightweight React state in `App.tsx`: tabs are
  Assistant / History / Settings via the integrated `BottomTabs`; a `session`
  view opens a structured capture/result session, and `devices` is a back-
  navigable `Desktop link` sub-screen (with Android hardware-back handling).
  Onboarding (`WelcomeScreen`) precedes the tabs. The Android `0.4.0` build also
  mounts the local Expo module `modules/aura-screen-orb` (`AuraScreenOrbModule`,
  foreground `AuraScreenOrbService` with `foregroundServiceType="mediaProjection"`,
  canvas `OrbOverlayView`, `ResultOverlayView` bottom answer sheet with
  drag-down dismissal, notification stop receiver) so a floating Daylights lens
  captures one screen frame on tap and shows the locally computed answer in a
  native overlay over the current app (`services/screen-orb.ts`,
  `hooks/useScreenOrb.ts`, `components/ScreenOrbSheet.tsx`). JS consumes the
  pending frame in the background, streams real loading/answer/error states back
  into the native sheet and keeps the saved `Screen scan` session in History;
  `Open in LocalPilot` opens that session. JS loads the native module
  optionally so older OTA binaries keep working (0.3.0 falls back to opening the
  app). See `docs/SCREEN_ORB.md`. All styling comes from
  `src/theme.ts` (Daylights palette/font ramp, 4-pt spacing, radii, motion, elevation)
  and the primitives in `src/components/ui.tsx` (AppText, AppButton, IconButton,
  Group/Row lists, BottomSheet/ConfirmSheet, ProgressBar, ToastStack) with
  Ionicons via `@expo/vector-icons` and safe-area insets via
  `src/components/safe-area.tsx` (optional `react-native-safe-area-context` on
  0.2.0+ binaries, JS fallback for 0.1.0 OTA compatibility); see
  `docs/UI_AUDIT.md`.
- **State** lives in `useAuraMobile.ts`: local store load/debounced save,
  conversation creation/selection, drafts, image picking/capture/persist,
  streaming analysis with cancel/retry, answer editing, sync auth, device
  registration, QR pairing, handoff inbox polling (15 s while signed in),
  explicit attachment sharing, cloud deletion, local data clearing, and
  diagnostics data.
- **AURA storage** uses Expo 58 `File`/`Directory`/`Paths`:
  `Paths.document/aura/store.json` plus `attachments/`, with corrupt-store
  backup rather than a crash. Session tokens and optional sync override live in
  `expo-secure-store`; a failed secure save returns `false`.
- **Vision** (`src/services/vision.ts`) is a singleton `QvacVisionProvider`
  configured with `ctxSize 8192`, `imageMaxTokens 1024`, `predict 640`,
  `timeoutMs 600000`, CPU device, and the QVAC registry constants for
  VisionPsy2-850M (downloaded on first use). It uses the same versioned prompts
  and `buildModelHistory` from `@aura/core` as desktop.
- **Media** (`src/services/files.ts`) uses `expo-image-picker` (library) and
  `expo-camera` (in-app camera modals) with MIME/size validation, copies chosen
  images into app storage, reads bytes for explicit sharing/upload, and
  downloads shared images via short-lived signed URLs. `expo-clipboard` handles
  explicit text copy from a message; `expo-sharing` is declared as a peer for
  future export flows but is not currently invoked.
- **Updates** (`src/services/updates.ts`) wraps `expo-updates`
  (`checkForUpdateAsync`, `fetchUpdateAsync`, `reloadAsync`); `app.config.js`
  adds the update URL/runtimeVersion/channel config from env when building with
  EAS, and `eas.json` defines preview (APK) and production (AAB) profiles.
  `scripts/publish-ota.mjs` publishes the current committed JS bundle once per
  compatible runtime listed in `app.json` (`expo.extra.aura.otaRuntimes`:
  `0.1.0`, `0.2.0`, `0.3.0` and `0.4.0`); `AURA_RUNTIME_VERSION` overrides the target runtime for
  each publish. The QVAC model cache lives under `Paths.document` and survives
  OTA JS updates.
- **Pairing** scans an `aura://pair?...` QR payload that carries only a
  short-lived one-time pairing token + session metadata (never access tokens or
  service keys).

## Backend (Supabase)

Migration `supabase/migrations/0001_init.sql` defines:

| Table | Purpose |
| --- | --- |
| `profiles` | User profile mirror of `auth.users` (auto-created by trigger). |
| `devices` | Registered devices per user with `device_name`, `platform`, `app_version`, `last_seen_at`, `revoked_at`. |
| `conversations` | Syncable conversation title, active preset, timestamps, soft delete, optional source device. |
| `messages` | Text history including `original_content`, `edited_at`, `preset`, `model_id`, `runtime`, `duration_ms`, optional extraction JSON, attachment ids. |
| `attachments` | Metadata only (no bytes): filename, MIME, size, `storage_path`, `shared_across_devices`, soft delete. Constraint enforces storage path when shared. |
| `handoffs` | Conversation id, source/target device, status (`pending/available/opened/revoked`), `attachment_ids_shared`, timestamps. |
| `model_runs` | Per-attempt model/runtime/device/duration/success/error code. |
| `pairing_sessions` | One-time pairing session with hashed token (`sha256`), expiry (5 min), used timestamp, target device; creation rate-limited (≤10 per 5 min per user). |
| `device_pairings` | Device pairing relationships. |

RPCs (`security definer`, `set search_path = public`, execute revoked from
`public` and granted only to `authenticated`) implement pairing creation,
redemption (single-use, expiry, source≠target, revoked-device checks), device
revocation, timestamp-guarded message edits with `original_content` preserved,
and `delete_own_data`. RLS owner policies apply to every table; inserts for
messages/handoffs/conversation source devices must reference non-revoked
devices. `aura-attachments` is a private bucket (25 MB, `image/jpeg`,
`image/png`, `image/webp`) with object policies keyed on the first path segment
`auth.uid()`; uploads are stored at `<userId>/<conversationId>/<attachmentId>`.
The `delete-account` Edge Function validates the caller's JWT, deletes their
storage objects, profile and auth user using a server-side service-role key.

**Sync and conflict model.** `createSyncEnvelope` includes only conversation
text/metadata plus attachment references — never local URIs or bytes. Uploading
an attachment requires `{confirmed: true}` at the service layer and explicit UI
consent; the UI shows size/preview and uploads the bytes to private storage,
then marks the attachment shared. Pull/merge (`mergeMessages`,
`mergeConversation`) is append-only for messages; for the same message id the
newer human edit wins, equal timestamps deterministically keep the server copy
and surface a conflict record; a newer local conversation snapshot is never
overwritten by older remote metadata. Sync failures are recorded
(`lastSyncError`) and surfaced with explicit retry controls (Sync now / Pull from
account / settings diagnostics); a package-level `SyncOutbox` deduplicating
retry queue exists and is unit-tested, but persisting/wiring it into both clients
is left for post-hackathon work (see `docs/POST_HACKATHON.md`). Handoff is a record plus
text sync; the target device polls incoming handoffs (desktop 6 s while signed
in/sync enabled; mobile 15 s) and shows them in an inbox where opening pulls the
conversation and marks the handoff opened. Shared images are downloaded on
demand via a 60-second signed URL; unshared images remain local and render as
"Not downloaded to this computer yet" with no upload button unless the user
chooses to share.

## Failure and degradation behavior

- Model missing/unloadable → `MODEL_LOAD_FAILED` user message; no fabricated
  answer. Missing file on desktop falls back to the SDK registry constant path
  (download on use) and Diagnostics shows the source.
- Inference timeout/cancel/SDK error → normalized `AuraError`; run recorded with
  failure code; retry available when retryable; cancellation keeps the engine
  ready.
- Sync unconfigured/offline → local-first continues; clear "Sync is not
  configured" state or outbox error with retry; no real-time promise.
- Insecure OS token storage (headless Linux) → session held in memory only and
  UI reports it was not persisted.
- Corrupt local store → quarantined backup and fresh store, no crash.
