# LocalPilot Vision Desktop 0.2.0

Desktop PC build of LocalPilot Vision, redesigned as a quiet **tray helper**: Setup is the only main window, and everyday use happens through a tiny capture bar, screenshot snip, and a waiting answer panel.

## What changed in 0.2.0

- **Invisible helper, Setup-only window:** the old Home / History / Activity dashboard is no longer the main window. On first launch Setup opens once to download the model, choose the optional orb, and link a phone; **Finish setup** hides the window to the tray. Reopen Setup from the tray or by double-clicking the tray icon.
- **Capture from any app:** press **Ctrl+Shift+Space** (`Cmd+Shift+Space` on macOS) or click the tray icon to open a compact opaque capture bar:
  - **Screen** — capture the whole display.
  - **Window** — pick a real open window from a thumbnail grid.
  - **Area** — drag directly on a frozen screen overlay to crop a region.
  - **Image** — choose an image file.
- **Waits for your question:** after capture, a solid dark panel shows the preview, an input box and the chips **Explain this**, **Read the text**, **What’s wrong?**. Nothing is sent to the model until you ask. Answers stream in the same panel with **Copy**, **Save note**, follow-up input, Stop and Try again.
- **Optional floating orb:** off by default; turn it on from Setup or the tray when you want a small capture button over your apps.
- **Recent scans live in the tray:** the tray menu lists recent scans; clicking one opens it in the answer panel. There is no separate History page.
- **Compact PC-native visual language:** same LocalPilot Vision Home dark palette (`#0A0B0D` / `#141519` / `#24262C`, `#F5F5F0` ink, `#8C9BFF` blue, `#FF5A14` orange) with smaller type, tighter radii, solid opaque windows and thin hairline borders instead of a mobile-style dashboard.
- **Faster scans:** the local VisionPsy2-850M worker now lives in the Electron main process and is preloaded once when the model cache is ready. Renderer windows no longer own or reload the model. The resolved backend is cached in `userData/backend.json`; GPU remains the default with automatic CPU fallback and a cached CPU choice avoids repeating failed GPU attempts. `AURA_MODEL_DEVICE=cpu|gpu` still overrides. Setup shows real model/backend status.
- **Preserved:** real local QVAC inference, local capture/session/attachment storage, safe Copy / Save note actions, update checks, and sync/pairing/handoff via Setup → Phone link.

## Download

- **Windows x64:** `LocalPilot-Vision-0.2.0-Setup.exe` — unsigned preview installer. Windows SmartScreen may show "Windows protected your PC"; choose **More info → Run anyway** only if you trust this build.
- **Linux x64:** `LocalPilot-Vision-0.2.0-linux-x86_64.AppImage` — `chmod +x` then run.

## First run notes

- **The AI model is not bundled** (about 550 MB). Setup → **Local AI** downloads the pinned VisionPsy2-850M files once into the local app-data `models` cache, or point `AURA_MODEL_PATH` / `AURA_MMPROJ_PATH` at local files. The cache is reused across updates.
- **Everyday use:** press `Ctrl+Shift+Space` or click the tray icon; choose Screen, Window, Area or Image; ask when the panel appears. Press Esc to cancel the bar, snip or panel.
- **Close to tray:** closing Setup hides it; quit from the tray menu.
- **Tray/startup:** LocalPilot Vision stays available from the tray while the Setup window is hidden.
- **Privacy:** inference runs locally on this PC; no cloud vision API is used. Optional sign-in/sync is only enabled if you configure Supabase in Setup → advanced settings or environment variables.
- **No signed installer / desktop auto-update yet:** desktop OTA requires a hosted HTTPS feed; releases here are manual downloads.
