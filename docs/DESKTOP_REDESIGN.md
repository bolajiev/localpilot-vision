# LocalPilot Vision — Desktop Control Centre Redesign

Scope: the Electron desktop app (`apps/desktop`), plus shared product identity
and the mobile companion navigation/link copy. The working local vision,
screen-capture, sync/handoff, model-cache, safe-action and settings logic is
preserved; this pass changes the interaction model, presentation, desktop
window controls and screen-observation pipeline.

## 1. Problems found before editing

- The desktop app was a generic chat layout: a 292px conversation sidebar and a
  single chat workspace with a centered hero, preset switch and a large bottom
  composer.
- Screen capture was composer-only and created a new capture every time; there
  was no persistent screen context, change detection, task stage or activity
  timeline.
- Typography was small and flat with repeated rounded cards/pills; there was no
  compact workspace.
- Bottom navigation existed only in the Expo mobile companion; its bar read as
  separate buttons with an outer top border. The desktop app uses a left control
  rail instead.
- No voice, OCR-first, or system mouse/keyboard control existed in the repo, so
  those were not faked. The redesign surfaces real activity states only.

## 2. New product model

**One product, two linked surfaces:**

- **LocalPilot Vision Desktop** — primary control centre:
  - Left **control rail**: brand, New task, Control Centre, Activity,
    Conversations, Companion link card, Handoff inbox, Settings, local-model
    status.
  - Top status bar: view title, screen observation action, phone-link status and
    Compact/Expand control.
  - Main working column: Active task panel with real stages (`Observe screen` →
    `Understand` → `Result`), streamed output, error/retry, structured latest
    result (`Instruction` recap → `Latest result` with full answer, metadata,
    original-output/edit/copy/save-note/suggested-command actions), and command
    dock.
  - Right context column: Screen awareness preview/change facts, Local runtime
    status/download, Recent activity feed.
  - Secondary views: **Activity** (session events + persisted model runs) and
    **History** (conversation list + full transcript workspace with follow-up
    composer).
  - **Compact floating mode** (`430×680`, always-on-top, minimum `360×520`,
    positioned at the edge of the display work area; global shortcut
    `Ctrl+Shift+Space` toggles compact/expanded and restores prior bounds).
- **LocalPilot Vision Mobile** — companion with the same product name, copy and
  linked-device pairing flow; its bottom tabs are one inset rounded bar
  (border, background and radius on the same container; active tab has a
  distinct raised pill), and the screens were subsequently restructured into
  the capture-first Assistant / History / Settings companion documented in
  `docs/MOBILE_COMPANION.md`.

Internal package names, bundle IDs, deep-link scheme and data paths remain
`@aura/*` / `aura` for safe upgrades and existing data continuity; visible
product branding is LocalPilot Vision.

## 3. Real screen-awareness pipeline

New Electron IPC in `electron/main/capture.ts` + `screen-diff.ts`:

- `capture:observe(sourceId?, { force? })`:
  - captures the selected screen/window (or the last observed source / primary
    screen) at capped resolution;
  - resizes to a 16×16 luminance signature and compares it with the cached
    signature for that source;
  - if fewer than 3% of sampled pixels changed (and `force` is false), returns
    `reused: true`, `changed: false` and the previously cached temp capture —
    no new temp PNG is written;
  - otherwise stores a new temp capture, removes the replaced cached temp file,
    and returns `changed: true` with real `difference`, dimensions, source and
    timestamp.
- The renderer calls this only on explicit **Observe screen** / **Check for
  changes** / **Choose window** actions; it never calls the vision model just
  to observe. The vision model runs only when the user sends an instruction.
- Captured context is attached automatically to the next Control Centre
  instruction (visible as "Using screen context · … · cached frame/new capture")
  and can be cleared.
- Processing states are derived from actual state: observing/capture IPC,
  local model loading progress, model inference/streaming, error/stop, or ready
  result. There are no timer-driven fake stages.
- The UI text "Screen unchanged · cached context reused" reflects real cache
  hits from the comparison.

## 4. Visual system and content quality

- Flat, dense Windows-productivity visual language: sharp `4–8px` radii, hairline
  borders, no gradients or large chat bubbles, restrained monochrome dark/light
  palettes; system Segoe UI/Cascadia-style stacks.
- Type hierarchy: 19px workspace heading, 19–22px task/empty headings, 14.5px
  section headings, 15px/1.68 reading text for answers, 10–12.5px monospace
  status/meta, uppercase 10px panel kickers. Answers stay full-width readable
  (max `78ch`) with structured `Instruction` vs `Output` separation and clear
  error/retry/stop/warning blocks.
- Context, task, result and command panels have one consistent border radius,
  background and spacing rhythm; mojibake/overflow from oversized chat UI is
  removed.
- Existing Settings, Capture, Pairing, Handoff, Safe-action and Auth modals were
  restyled with the same tokens and LocalPilot Vision branding.

## 5. Linking flow

- Desktop: `Link phone` / `Set up linking` in the control rail or top bar opens
  the pairing modal; when sync is configured and signed in it immediately
  generates the one-time QR code (existing short-lived single-use token flow).
- Mobile: the same product name and scanner copy point to
  `LocalPilot Vision → Devices → Show pairing code`; scanning and confirming
  completes pairing.
- If Supabase is not configured, both surfaces show the existing guided setup
  state rather than pretending to be linked. No new backend or credentialless
  pairing was invented.

## 6. Advanced capabilities implemented in this pass

- Real screen-change detection + cached screen context (no redundant captures).
- Compact always-on-top floating window mode with global shortcut.
- Activity timeline and persisted model-run history.
- Shared product identity across desktop and mobile; integrated mobile bottom
  tab bar with consistent border/radius and active state.
- One-entry-point linking and structured screen/runtime/status control centre.

### Advanced work that can be added next (not faked now)

- **OCR-first fast path** via QVAC's `ggml-ocr` plugin (`OCR_LATIN` /
  DocTR recognizer, one-time cached model) before invoking the vision LLM on
  text-heavy screens.
- **Region capture/crop** with a drag rectangle or active-window detection.
- **Voice input** via local QVAC Whisper (`whispercpp-transcription`) or a
  Windows speech bridge; needs mic permissions and a real audio pipeline.
- **Guarded computer actions** (open app/file/URL, copy/paste, etc.) with
  explicit permission dialogs, scope previews, execution verification and an
  audit trail; requires a Windows-tested OS automation backend.
- Multi-step task queue and scheduling with pause/resume/approval checkpoints.

## 7. Verification

- `npm run build -w @aura/desktop` — pass (Vite renderer + esbuild main/preload).
- `npm run typecheck` — all workspaces pass.
- `npm run lint` — pass.
- `npm run test` — **13 files / 106 tests** pass, including new
  `tests/screen-diff.test.ts` (3), `tests/desktop-control-centre.test.tsx` (3),
  and the expanded `tests/desktop-app.test.tsx` (observe/cache stage test).
- `npm run smoke:desktop` — **16/16 checks pass** under Xvfb:
  - LocalPilot Vision Control Centre loads with title `LocalPilot Vision`;
  - renderer isolation + narrow preload surface (now including `windowMode`);
  - real `capture:observe` captures a live screen and returns `reused: true` on
    an unchanged second observation with the same cached path;
  - compact mode resizes the real Electron window (`430×680`, always-on-top),
    updates renderer class and restores expanded mode (`≥1000px`, not on top);
  - local-store persistence + secondary History transcript render;
  - Control Centre structured result view; Link phone modal; Settings/Local AI;
    light/dark theme switch; zero console/page errors;
  - screenshots: `evaluation/outputs/desktop-control.png`,
    `desktop-result.png`, `desktop-history.png`, `desktop-compact.png`,
    `desktop-settings.png`, `desktop-light.png`.
- Mobile companion: TypeScript/lint/Vitest pass; bottom tab bar checked in a
  temporary RN Web render at `390×844` (integrated border/radius, aligned
  icons/labels, active pill, badge).
- **Not verified:** physical Windows host rendering/backdrop/IME/global-hotkey
  behavior, real on-device voice/OCR/automation (not implemented), live Supabase
  pairing with two physical devices, and packaged Windows installer.
