# LocalPilot Vision Desktop 0.1.3

Desktop PC build of LocalPilot Vision using the supplied **desktop design project** (Home, capture intake, chat result, History, Activity, Settings, dialogs, Screen orb + screen chat) in the **LocalPilot Vision Home dark** palette.

## What changed in 0.1.3

- **Desktop follows your supplied 1440×900 design project:**
  - **Rail** — LocalPilot Vision mark, orange **Quick scan** button, four nav items (Home, History, Activity, Settings) and the bottom **“Runs on this computer. No cloud vision.”** card.
  - **Top bar** — page title on the left, shortcut pill and real model-status pill on the right. Removed the old duplicate breadcrumb, Link phone clutter and duplicated topbar Quick scan.
  - **Home** — “What do you see?” / “Capture your screen, a window or an image, then ask.”, the large scanner card with corner brackets + rings + orange dot and **Quick scan**, three capture cards (Observe screen / Choose window / Attach image) and three status cards (Screen orb / Phone link / Local model).
  - **Capture intake** — “New capture” with large preview card, **Attached image** chip, **Full size** photo preview and **Retake**, plus the “Ask about it” card with suggestion chips (**Explain this**, **Read the text**, **What is wrong?**), local privacy note and full-width orange **Analyze capture**.
  - **Chat result** — centered 760px thread, right-aligned attachment + question bubble, `LocalPilot · Answered on this computer`, **Copy / Save note** pills only (no Edit UI), and an always-ready **Ask a follow-up** pill composer. Removed old on-demand follow-up/header clutter.
  - **History** — Search scans + Clear history, Today/Yesterday groups, full-width scan cards with 72px thumbnail, snippet, time and Ready/Incomplete pill. Deleted the old split contact-sheet pane.
  - **Activity** — supplied two-column layout: Events cards and Model runs cards with Done/Stopped status and Total time / First token / Tokens stats (unknown runtime stats are shown honestly as `—`).
  - **Settings** — supplied four-card page: Local AI, Sync, Privacy, Diagnostics. Removed the Light/Dark theme switch and the old tabbed modal as the main Settings screen (advanced sync/account/device modal remains behind “Sync setup, account & advanced diagnostics…” and pairing/inbox buttons).
  - **Dialogs** — rounded dark dialog panels, `Choose a window` selection grid with Cancel/Capture, `Pair your phone`, `Clear all scans?`, `Send image to phone?` with image preview, and full-size Photo preview.
  - **Screen chat popup** — matches the supplied Orb/popup board: dark rounded card with orange top rule, “Screen chat” header + Open in app + close, Captured frame proof card, question bubbles, streaming/error cards, Copy / Save note actions, composer with + (scan screen again) and circular orange send.
- **Dark is the single theme:** applied before first paint; older saved `light` settings migrate to dark.
- **Faster replies kept from 0.1.2:** compact local vision budget (`ctxSize 2048`, `imageMaxTokens 96`, `predict 48`, 4 CPU threads, 300 s timeout), GPU requested first with automatic CPU fallback (`AURA_MODEL_DEVICE=cpu` forces CPU), compact honesty/safety prompts + 25-word answer instruction, 2-message / 1200-char follow-up history cleared for a newly attached image, and eager model preload after startup.
- **Local inference, capture cache, History storage, sync/pairing/handoff, safe actions, update checks and the floating orb** are preserved.

## Download

- **Windows x64:** `LocalPilot-Vision-0.1.3-Setup.exe` — unsigned preview installer. Windows SmartScreen may show "Windows protected your PC"; choose **More info → Run anyway** only if you trust this build.
- **Linux x64:** `LocalPilot-Vision-0.1.3-linux-x86_64.AppImage` — `chmod +x` then run.

## First run notes

- **The AI model is not bundled** (about 550 MB). LocalPilot Vision downloads the pinned VisionPsy2-850M GGUF files once into its local app-data `models` cache from **Settings → Local AI** (or the Local model card), or you can point `AURA_MODEL_PATH` / `AURA_MMPROJ_PATH` at local files. The cache is reused across future updates.
- **Usage:** tap the floating orb, use the tray **Quick scan** item, or press `Ctrl+Shift+Space` (`Cmd+Shift+Space` on macOS). The small screen chat opens without stealing keyboard focus so you can keep working in other apps; type follow-ups, drag the panel by its header, or press Esc/Stop to collapse back to the orb.
- **Close to tray:** closing the main window hides it to the system tray.
- **Privacy:** inference runs locally on this PC; no cloud vision API is used. Optional sign-in/sync is only enabled if you configure Supabase in Settings or environment variables.
- **No signed installer / desktop auto-update yet:** the Windows build is unsigned and desktop OTA requires a hosted HTTPS update feed; releases here are manual downloads. Mobile updates remain on the separate Expo/EAS preview channel.
