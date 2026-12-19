# Post-Hackathon Roadmap

Prioritized follow-up work. Items marked **launch blocker** must be completed
and recorded before AURA is presented as production-ready, because they are
currently unverified or intentionally narrow.

## 1. Verify on target hardware (launch blockers)

- **Physical Android:** run the Expo prebuild with `@qvac/sdk/expo-plugin` on a
  supported arm64 device, install a release build, verify real local VisionPsy2
  inference, model download/pre-provisioning, memory/thermal behavior, streaming,
  cancel/retry, secure token storage, camera/gallery permissions, QR pairing,
  handoff, and explicit attachment sharing. Record model/runtime/latency per
  device as required by the spec's "prove inference early".
- **Windows:** build and sign the NSIS installer on Windows CI, install and
  launch it, verify the one-time `<userData>/models` cache/download and that updates keep it, live auto-update from a signed `latest.yml` feed, DPAPI session persistence,
  GPU/CPU backend options, screen capture over multi-monitor/DPI, clipboard
  behavior, and handoff with a physical Android device.
- **Live Supabase:** deploy migrations + Edge Function to a staging project and
  add executable integration tests (local Supabase/Postgres) for RLS, storage
  policies, pairing RPCs, revoking devices, edit timestamp guard, conversation
  deletion cleanup, and account deletion. Current evidence is static/mocked.

## 2. Finish the sync and handoff UX

- Wire a real "Delete account" flow in desktop/mobile settings that calls the
  `delete-account` Edge Function with the user's access token (and/or
  `delete_own_data` RPC) with clear confirmation; surface failures honestly.
- Persist and wire `SyncOutbox` into both clients (queued per-conversation sync,
  retry all, visible pending count across restarts); currently clients show
  `lastSyncError` and rely on explicit Sync now/Pull retry.
- Consider Supabase Realtime subscriptions for handoffs/messages with polling
  fallback; current handoff polling is 6 s (desktop) / 15 s (mobile).
- Improve offline conflict UX: show conflict details/history rather than a
  toast summary; decide attachment retention policy for shared images deleted
  on one device.
- Optional client-side encryption design for synced text/shared images with
  user-held keys (today: TLS + Supabase access controls/RLS, not E2E).

## 3. Quality and performance of local inference

- Benchmark 490M explicitly on low-end phones and integrated GPUs; only switch
  when the user chooses it or a documented, visible setting is applied — never
  silently.
- Investigate GPU/OpenCL backends supported by QVAC on target devices, image
  token budgets, and warm-start strategies. CPU-only VPS results (median 247 s
  per answer) are not representative of optimized hardware but show the
  interactive-latency risk.
- Build a larger internal evaluation set (real photos, handwriting, rotated and
  glare-heavy documents, non-English labels, multi-window screenshots) with
  pre-registered rubrics and per-case ground truth; track hallucination and
  correction rates over model/prompt changes. Keep the hackathon 3-case report
  as historical evidence, not a general accuracy claim.
- Improve prompts/output handling for cropped images and small labels, and
  consider optional structured extraction UX in the answer card (the parser is
  implemented in `@aura/core`; UI integration is minimal).
- Add regression tests that run the evaluation runner in dry-run in CI and gate
  a small smoke inference on a scheduled GPU/device runner.

## 4. Security hardening

- Remove `http://localhost:*`/`ws://localhost:*` from the production CSP (keep
  only in dev), add a strict `frame-ancestors`/`X-Frame-Options` response policy
  if ever served over HTTP, and review Electron fuses for production builds.
- Add upload rate limits/abuse controls and optional content scanning for shared
  attachments; revisit 25 MB limit and image formats per platform memory.
- Audit transitive dependencies (`npm audit` reports advisories in the current
  tree; review and update before public distribution), pin/sign releases, and
  produce SBOM/third-party notices for packaged builds (include
  `docs/third_party/qvac-sdk-NOTICE.txt` and model licences).
- If any future computer-use capability is added, it requires a separate
  permission model, visible action preview, explicit confirmation per action,
  and an audit log; the MVP deliberately stops at copy/note actions.

## 5. Product and accessibility polish

- Physical-device accessibility audit: Windows Narrator/NVDA keyboard traversal
  of dialogs and answer editing; Android TalkBack focus order and 48 dp touch
  targets; verify color contrast in light/dark themes.
- Add localisation scaffolding (prompts and UI are English-only now); ensure
  RTL support if added.
- Better large-history handling (virtualized lists/pagination) and an export
  format for notes/answers.
- Add mobile component tests (`@testing-library/react-native`) and packaged
  end-to-end tests (Windows + Android) with seeded local stores and fake
  QVAC/Supabase boundaries, plus a small repeated real-inference smoke.
- UX for permissions/network states: explicit indicator when mobile downloads
  the model or when sync requires internet; remember last failure reason in
  diagnostics.
