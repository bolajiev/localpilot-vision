# NOTICE and Attribution

AURA is an independent hackathon project (working codename "AURA"; verify
trademark/domain before public launch). It is licensed under the Apache License,
Version 2.0 (see [LICENSE](LICENSE)); the root licence carries
"Copyright 2026 AURA contributors".

## Models

- **QVAC VisionPsy2-850M** (primary) and **VisionPsy2-490M** (explicit fallback,
  not used in the recorded evaluation): Apache-2.0 per the QVAC model catalog.
  Model card/source: <https://huggingface.co/qvac/VisionPsy2-850M-GGUF> and
  <https://huggingface.co/qvac/VisionPsy2-490M-GGUF>. GGUF files are not
  committed to this repository; see `README.md` for download instructions and
  SHA-256 hashes. Model licences and any use restrictions from the model
  publisher apply to distributions of the model files.

## Runtime and services

- **QVAC SDK** (`@qvac/sdk@0.27.0`): Apache-2.0, Copyright 2026 Tether Data,
  S.A. de C.V. The SDK's required NOTICE (including third-party component and
  model notices for components bundled by the SDK) is reproduced at
  [`docs/third_party/qvac-sdk-NOTICE.txt`](docs/third_party/qvac-sdk-NOTICE.txt)
  and must accompany distributions containing the SDK. Its licence text is the
  Apache-2.0 licence.
- **Supabase** (`@supabase/supabase-js`): MIT. Supabase hosted backend services
  are optional and governed by the user's Supabase project terms.
- **Expo / React Native** (`expo`, `expo-camera`, `expo-file-system`,
  `expo-image-picker`, `expo-secure-store`, `expo-sharing`, `expo-clipboard`,
  `expo-status-bar`, `expo-device`, `expo-build-properties`, `expo-updates`,
  `expo-font`, `@expo/vector-icons` (Ionicons, MIT), `react-native`,
  `react-native-safe-area-context` (MIT), `react-native-bare-kit`): MIT (Expo /
  React Native packages and Ionicons) and Apache-2.0
  (`react-native-bare-kit`); see each package's licence in `node_modules`.
- **Electron**: MIT (Electron contributors / GitHub Inc.). **electron-builder**:
  MIT. **electron-updater**: MIT. **React / React DOM**: MIT. **Zod**: MIT.
  **Vite**, **Vitest**,
  **esbuild**, **tsx**, **Testing Library**, **jsdom**, **ESLint**: MIT.
  **Playwright-core**: Apache-2.0. **TypeScript**: Apache-2.0. **qrcode**:
  MIT. **dotenv**: BSD-2-Clause.

Full licence texts for installed dependencies are in their respective
`node_modules/<package>/LICENSE*` files and are not duplicated here. Run a
licence/SBOM scan before packaging public binaries (`docs/POST_HACKATHON.md`).

## Evaluation images

All three evaluation images in `evaluation/cases/` are **original synthetic
illustrations** generated deterministically by `scripts/generate-eval-images.py`
for this repository. They contain no personal data, real account information,
or third-party copyrighted assets, and the text strings (e.g. "NOVA
ELECTROLYTICS", "Atlas Sync", `www.nova-example.invalid`) are fictional. They may
be reused with this repository. Rendering used the DejaVu font family
(Bitstream Vera / Arev licence, DejaVu changes public domain); font files are
not redistributed here.

## Fonts and assets in the app

The applications use system font stacks and inline SVG icons authored in this
repository (`apps/desktop/src/components/Icons.tsx`, mobile UI primitives); no
third-party image assets are bundled.

## Product naming

"AURA" is a working codename. No claim is made to trademark or domain
availability; verify before public launch as noted in the build specification.
