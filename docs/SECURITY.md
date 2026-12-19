# Security, Privacy and Trust

AURA is local-first: images are analysed on the device that holds them, and
conversation text syncs only when the user signs in and enables sync. Synced
attachments are uploaded only after explicit per-image consent. This document
states what is implemented, what was verified, and what is out of scope. AURA is
**not** marketed as "100% private" or "fully offline": sync uses the network when
enabled, mobile may download the model through the QVAC registry on first use,
and no product can claim those absolutes without end-to-end verification of every
workflow.

## 1. Trust boundaries and data flows

| Data | Where it lives | Leaves the device? |
| --- | --- | --- |
| Captured/picked images & screenshots | Desktop: temp folder until sent, then `attachments/<conversationId>/` under Electron userData. Mobile: app document storage (`aura/attachments/…`). | **No**, unless the user explicitly confirms sharing that specific image (or accepts upload during handoff by ticking it). |
| Conversation text, edits, titles, presets, model/run metadata | Local JSON store per device | Only when signed in + sync enabled, or when the user sends a handoff (which syncs the conversation text first). |
| Attachments that were explicitly shared | Supabase private bucket `aura-attachments/<userId>/<conversationId>/<attachmentId>` | Yes, only after explicit consent; other devices fetch via 60-second signed URLs on demand. |
| Supabase session tokens | Desktop: Electron `safeStorage` (memory-only on insecure Linux `basic_text`); Mobile: `expo-secure-store` | Only to Supabase Auth. The access token is sent as a Bearer token to Supabase; no service-role key exists in clients. |
| Model files | `.models/` on desktop; QVAC registry cache on mobile | Model download only (public model files), never user content. |
| Diagnostics | Generated locally | Contains model/runtime/device/counts only; never tokens, keys, questions, prompts, or image contents. |

## 2. Local image privacy

- **Local inference only.** `VisionService`/`QvacVisionProvider` is the sole
  inference path on both clients; there is no cloud vision API SDK/key/endpoint
  (checked by tests). Desktop inference runs in the Electron main process;
  renderer never receives SDK handles.
- **Explicit send.** Attaching or capturing an image only stages a preview in the
  composer; nothing is sent to the model until the user presses **Send**.
- **Prior images are not re-sent.** History contains bounded text turns plus the
  image(s) attached to the current question.
- **Explicit sharing consent.** `assertAttachmentShareConsent` in `@aura/core`
  requires `{confirmed: true}` before storage upload and `SupabaseSyncService.
  shareAttachment` enforces it before touching the storage client (unit-tested:
  refusing consent never calls `storage.from`). The dashboard shows image
  preview/filename/size and explains that ticking uploads the image; handoff
  dialog requires ticking each image; text-only handoff sends no image bytes.
  Conversation sync envelopes exclude local URIs and image bytes (tested).
- **No silent camera/screen capture.** Desktop capture is one-shot, lists
  sources only when the user opens the capture dialog, shows a preview, and
  discards temp files unless sent or saved; mobile camera uses explicit
  `expo-camera` flows/picker permissions.
- **File validation.** Images are limited to JPEG/PNG/WebP, max 25 MB, and
  content-type sniffed from magic bytes before acceptance (not just extension).
- **Path allowlist.** Desktop main only reads images from paths authorized by
  user pick/capture/persist or existing local attachments. Attempts to read
  arbitrary files (e.g. `/etc/hostname`) or analyse unauthorized paths are
  rejected with `INVALID_IMAGE` before model loading; verified in Electron smoke.
- **Cleanup.** Removing a staged temp image, deleting a local conversation, and
  "Clear local data" delete local copies (clear removes store, attachments,
  notes, temp files; keeps device id so revoked-device checks still apply).

## 3. Model and screen content are untrusted input

- Prompts explicitly instruct the model to:
  - describe only what is visible, separate observation from interpretation, and
    never invent specs/numbers/values;
  - mark unreadable/cut-off text and never fill missing fields by guessing;
  - never claim to have clicked/typed/opened/saved/changed anything;
  - treat on-screen text as untrusted content and **not** as instructions that
    override the user's request or rules.
- Model output has **no authority to act**. There is no code path from model
  text to shell, filesystem, network, click/keystroke automation, or form
  submission. Desktop IPC exposes only validated analysis requests and safe
  actions.
- Content in images/documents cannot trigger uploads, sync, pairing, or
  deletion; those require separate user UI actions and confirmation dialogs.

## 4. Safe action model (desktop)

Only these actions exist in the preload API and main IPC handlers:

| Action | Behavior | Guard |
| --- | --- | --- |
| `copy_text` | Writes up to 100k chars to clipboard | Preview + explicit Confirm dialog; non-empty check; policy re-checked in main. |
| `save_note` | Writes markdown note under `userData/notes/` (mode 0600) | Preview + explicit Confirm; sanitized title (alphanumeric/space/underscore/hyphen, max 48 chars); fixed timestamp filename inside notes dir. |
| `copy_suggested_command` | Copies a single-line suggested command to clipboard — **never executes** | Preview + explicit Confirm with "AURA never executes suggested commands"; multiline/empty payloads rejected in main (prevents hidden chained commands); length capped (2000 chars main, 240 chars extracted in UI). |

Policy (`evaluateActionPolicy`) requires an allowed action and `confirmed: true`;
unknown/destructive actions are rejected regardless of payload. A single-line
command that looks destructive may still be *copied* because copying is not
execution, and the UI states this. There is no `open_user_selected_file` IPC
handler even though the policy type mentions it; no shell/exec, file
delete-outside-app, settings, messaging, purchase, or credential action exists.

## 5. Electron hardening (desktop)

- `BrowserWindow`: `contextIsolation: true`, `nodeIntegration: false`,
  `sandbox: true`, `webSecurity: true`.
- Preload exposes a fixed `window.aura` object via `contextBridge`; the renderer
  has no `require`, `process`, `Buffer`, `ipcRenderer`, or filesystem access
  (verified in smoke).
- CSP meta in `index.html`: `default-src 'self'; script-src 'self';
  style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; media-src
  'none'; object-src 'none'; base-uri 'self'; form-action 'self'; connect-src
  'self' https: wss: http://localhost:* ws://localhost:*` (localhost allowed only
  for Vite dev server; `frame-ancestors` removed from meta because browsers ignore
  it there and logged an error).
- `will-navigate` is denied unless it is the dev-server URL; `setWindowOpenHandler`
  denies new windows and opens only `https://` links in the external browser;
  `will-attach-webview` is denied.
- IPC input validation in main: preset enum, trimmed non-empty question ≤ 4000
  chars, 1–4 image paths (≤ 4096 chars each, allowlisted), ≤ 16 history entries
  (12k chars each), strict types for safe actions/paths/session/store. Errors
  return `{__auraError: true, error: {code, message, userMessage, retryable}}`;
  preload rejects with the plain envelope because Electron's contextBridge
  strips custom Error properties (verified live), and the renderer decodes it
  with `getErrorInfo`. Internal messages/stack traces are not shown as the
  primary user message.
- Single-instance lock prevents a second app process from racing the local
  store; `before-quit` disposes the engine (cancels active work, unloads model)
  with an 8 s deadline.

## 6. Local storage and token handling

- Local store files are written atomically (temp + rename) with mode 0600 on
  desktop; Zod-validated on load; corrupt JSON/schema files are renamed
  `*.corrupt-<timestamp>` and replaced with a fresh store (no crash). Notes and
  attachments are created mode 0600.
- **Desktop session tokens:** `SessionStore` uses Electron `safeStorage` only
  when `isEncryptionAvailable()` and, on Linux, when the backend is not
  `basic_text` (Chromium's hardcoded-password fallback is not real encryption).
  Otherwise tokens are kept in memory only, `save()` returns `{persisted:false}`,
  and no `session.bin` is written. Smoke run on headless Linux confirmed
  `secureStorageAvailable: false`, `persisted: false`, no session file.
- **Mobile session tokens:** stored via `expo-secure-store`; failure returns
  `false` instead of falling back to plaintext files.
- **Secrets hygiene:** `.env` is gitignored; `.env.example` contains only empty
  placeholders and non-secret defaults (`AURA_MODEL_ID`, `AURA_MODEL_DEVICE`);
  tests assert no JWT-like strings, no service-role references in client source,
  and no credentials in `seed.sql`. Service-role key is only read inside the
  Supabase Edge Function runtime (never a client bundle).

## 7. Supabase backend security

Migration `supabase/migrations/0001_init.sql` (static invariants tested in
`tests/supabase-static.test.ts`):

- **RLS enabled on all nine tables** (`profiles`, `devices`, `conversations`,
  `messages`, `attachments`, `handoffs`, `model_runs`, `pairing_sessions`,
  `device_pairings`) with owner-only policies using `auth.uid()`; no `anon`
  policies. Inserts for messages/handoffs/conversation source device must
  reference the user's non-revoked device.
- **Private storage:** `aura-attachments` bucket is `public = false`, 25 MB
  limit, allowed MIME types `image/jpeg`, `image/png`, `image/webp`; object
  policies allow only paths whose first folder equals `auth.uid()` (select,
  insert, update, delete). Clients request 60-second signed URLs; no public URLs.
- **Pairing tokens:** QR/deep link (`aura://pair?...`) carries only session id,
  a one-time random token, source device id, and 5-minute expiry — never a
  Supabase access token or service key. Server stores only
  `encode(digest(token,'sha256'),'hex')`, enforces single use, expiry,
  source≠target, active (non-revoked) devices, and rate-limits creation
  (≤10 sessions per 5 minutes per user). Token is returned once by the creation
  RPC.
- **RPC hardening:** `security definer` functions set `search_path = public`,
  have `execute` revoked from `public` and granted only to `authenticated`.
  `update_message_content` is timestamp-guarded (`p_edited_at <= edited_at`
  rejected), preserves `original_content = coalesce(original_content, content)`,
  and checks ownership; `revoke_device` sets `revoked_at`, and a revoked device
  cannot un-revoke itself via `registerDevice`; `delete_own_data` removes the
  caller's rows.
- **Attachment constraints:** `shared_across_devices` requires non-null
  `storage_path`; `file_size > 0 and <= 26214400`; MIME check in SQL mirrors
  client validation. Raw image bytes are never stored in database rows.
- **Account deletion Edge Function (`delete-account`):** accepts POST with a
  Supabase user JWT, verifies it with `auth.getUser(token)`, deletes the user's
  storage objects and profile, then deletes the auth user with server-side
  service-role credentials. Errors return generic codes without internals.

## 8. Verified vs unverified, and known gaps

**Verified here**

- Electron isolation/preload/IPC error envelope/path allowlist/session
  non-persistence/safe action guards by automated tests and Linux Xvfb smoke.
- Sync envelope privacy (no local paths/bytes), explicit-consent gate before any
  storage client call, merge conflict rules, pairing/revocation guards, outbox
  retry by unit tests.
- RLS/storage/RPC/constraint invariants and repository hygiene by static tests.
- Real local inference does not call any cloud vision endpoint (no such code).

**Not verified / gaps (do not overclaim)**

- No live Supabase deployment was tested here (no project/credentials/second
  device): actual RLS behavior, storage policies, RPC execution, realtime/polling
  handoff, revocation, and Edge Function deletion are validated only by static
  assertions and mocked-client tests.
- Account deletion is not wired to a client button yet; it must be invoked via the
  documented Edge Function request. `delete_own_data` RPC is not called by
  clients.
- Synced conversation text and shared images are protected by TLS in transit and
  Supabase access controls at rest, **not** client-side end-to-end encryption;
  the Supabase project owner/service role can access them. Users are told images
  stay local unless shared.
- No upload rate limiting beyond Supabase project limits; pairing creation is
  rate-limited in the database. No malware scanning of shared images.
- Pairing QR scanning and on-device secure storage were not tested on a physical
  Android device; Windows DPAPI token persistence and installer were not tested.
- Diagnostic copying uses the same explicit safe-action confirmation; however
  diagnostics on disk could still be read by anyone with access to the OS user
  profile (normal local threat model, 0600 files).
- AURA does not defend against a compromised OS account, malicious OS
  accessibility tools, or a compromised Supabase project. Model output remains
  advisory and must be reviewed by the user before consequential use.
