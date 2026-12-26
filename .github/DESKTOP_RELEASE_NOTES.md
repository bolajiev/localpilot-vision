# LocalPilot Vision Desktop

Desktop PC build of LocalPilot Vision: floating quick-scan orb, small non-focus-stealing multi-turn screen chat, and the open cardless Assistant / History / Activity workspace.

**Slim package:** this build bundles only the llama.cpp vision runtime the PC app uses. It excludes mobile/Expo dependencies, unused QVAC audio/image/OCR engines, non-target OS prebuilds, source maps/types and extra Electron locales, so the download is much smaller than the first preview: **282 MB** for the Windows installer (down from 792 MB) and **351 MB** for the Linux AppImage (down from 1.02 GB). The remaining size is mostly the bundled QVAC native vision runtime and Electron itself.

## Download

- **Windows x64:** `LocalPilot-Vision-0.1.1-Setup.exe` — unsigned preview installer. Windows SmartScreen may show "Windows protected your PC"; choose **More info → Run anyway** only if you trust this build.
- **Linux x64:** `LocalPilot-Vision-0.1.1-linux-x86_64.AppImage` — `chmod +x` then run.

## First run notes

- **The AI model is not bundled** (about 550 MB). LocalPilot Vision downloads the pinned VisionPsy2-850M GGUF files once into its local app-data `models` cache from **Settings → Local AI** (or the Local model row), or you can point `AURA_MODEL_PATH` / `AURA_MMPROJ_PATH` at local files. The cache is reused across future updates.
- **Usage:** tap the floating orb, use the tray **Quick scan** item, or press `Ctrl+Shift+Space` (`Cmd+Shift+Space` on macOS). The small screen chat opens without stealing keyboard focus so you can keep working in other apps; type follow-ups, drag the panel by its header, or press Esc/Stop to collapse back to the orb.
- **Close to tray:** closing the main window hides it to the system tray.
- **Privacy:** inference runs locally on this PC; no cloud vision API is used. Optional sign-in/sync is only enabled if you configure Supabase in Settings or environment variables.
- **No signed installer / desktop auto-update yet:** the Windows build is unsigned and desktop OTA requires a hosted HTTPS update feed; releases here are manual downloads. Mobile updates remain on the separate Expo/EAS preview channel.
