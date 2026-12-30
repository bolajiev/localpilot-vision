# LocalPilot Vision Desktop 0.1.2

Desktop PC build of LocalPilot Vision: the same **LocalPilot Vision Home dark instrument design** as the phone app, a floating quick-scan orb, a small non-focus-stealing multi-turn screen chat, and the open Assistant / History / Activity workspace.

## What changed in 0.1.2

- **LocalPilot Vision Home dark design on every desktop surface:** near-black canvas (`#0A0B0D`), charcoal cards (`#141519`), hairline borders (`#24262C`), blue local accents (`#8C9BFF`) and signal orange (`#FF5A14`) for capture and primary actions. Applies to Home, capture intake, Chat, History, Activity, Settings, dialogs, the floating orb and the quick screen chat. Dark is now the single theme.
- **Faster replies:** the desktop uses the compact local vision budget (`imageMaxTokens 96`, `predict 48`, context `2048`), 4 CPU threads, GPU requested by default with automatic CPU fallback, compact honesty/safety prompts with a 25-word answer limit, bounded 2-message / 1200-character follow-up history (no history when a new image is attached), and eager model preload after startup. `AURA_MODEL_DEVICE=cpu` still forces CPU.
- **Same interaction rules as mobile:** the answer action row is **Copy / Save note** only (the Edit answer UI is removed; older edited messages still show their preserved original), and attachment / intake / pending images open a full-size photo preview dialog.
- **Floating orb + screen chat** keep the same always-on-top, non-focus-stealing, drag, Escape/Stop, copy and Open in app behavior.

**Slim package:** the build bundles only the llama.cpp vision runtime the PC app uses. It excludes mobile/Expo dependencies, unused QVAC audio/image/OCR engines, non-target OS prebuilds, source maps/types and extra Electron locales.

## Download

- **Windows x64:** `LocalPilot-Vision-0.1.2-Setup.exe` — unsigned preview installer. Windows SmartScreen may show "Windows protected your PC"; choose **More info → Run anyway** only if you trust this build.
- **Linux x64:** `LocalPilot-Vision-0.1.2-linux-x86_64.AppImage` — `chmod +x` then run.

## First run notes

- **The AI model is not bundled** (about 550 MB). LocalPilot Vision downloads the pinned VisionPsy2-850M GGUF files once into its local app-data `models` cache from **Settings → Local AI** (or the Local model row), or you can point `AURA_MODEL_PATH` / `AURA_MMPROJ_PATH` at local files. The cache is reused across future updates.
- **Usage:** tap the floating orb, use the tray **Quick scan** item, or press `Ctrl+Shift+Space` (`Cmd+Shift+Space` on macOS). The small screen chat opens without stealing keyboard focus so you can keep working in other apps; type follow-ups, drag the panel by its header, or press Esc/Stop to collapse back to the orb.
- **Close to tray:** closing the main window hides it to the system tray.
- **Privacy:** inference runs locally on this PC; no cloud vision API is used. Optional sign-in/sync is only enabled if you configure Supabase in Settings or environment variables.
- **No signed installer / desktop auto-update yet:** the Windows build is unsigned and desktop OTA requires a hosted HTTPS update feed; releases here are manual downloads. Mobile updates remain on the separate Expo/EAS preview channel.
