# VisionPsy Hackathon Submission Alignment

Checked against the official DoraHacks page on **2026-12-19**:
<https://dorahacks.io/hackathon/visionpsy/detail>.

**Event:** VisionPsy Hackathon: Build Agents That See (Tether), online on
DoraHacks.

**Yes — AURA is built for this hackathon.** It targets **Track 01 · Everyday
apps**: "Use VisionPsy2 to make an everyday task easier. Choose the problem and
who you want to help." AURA helps everyday users understand a photo, document,
or computer screen locally on their phone/computer and continue the same
conversation on the other device. It deliberately does **not** target Track 02
(Computer use) because the build specification forbids unsafe autonomous
desktop actions, and it is not a Track 03 game fine-tune.

## Key dates (from the DoraHacks page, UTC)

| Milestone | Date |
| --- | --- |
| Pre-registration opened | 2026-12-18 09:53 UTC |
| Submissions open | 2027-01-11 12:00 UTC |
| Registration & submissions close | 2027-01-17 16:00 UTC |
| Planned judging | 2027-01-18 to 2027-01-19 |

As of 2026-12-19 the page shows "Submission starts in 22 days" — this repository
is ready to finalise and submit when the window opens. Build/setup/results work
is in this repo; the remaining actions are listed in the checklist below.

## Getting-started guidance alignment

- The page recommends putting the image **before** the question and keeping
  thinking disabled (`enable_thinking=False` in the Transformers example).
  AURA's `QvacVisionProvider` sends `{type:'media'}` items **before**
  `{type:'text'}` and sets `reasoningBudget: 0`; `buildPrompt` keeps the
  versioned rules before the user question. See `docs/AI_PIPELINE.md`.
- Platform technology listed: **QVAC** and **VisionPsy2**. AURA uses the
  official `@qvac/sdk@0.27.0` runtime with the real
  `VisionPsy2-850M-q4_k_m-imat.gguf` + `mmproj-VisionPsy2-850M-q8.gguf` files whose
  SHA-256 hashes match the SDK registry constants. No other vision model is used.
- The page allows other tools/models; AURA reuses Supabase, Expo, Electron,
  React, Zod and standard tooling for the non-vision parts (see "Reuse" below).

## Required submission items and where they live

| DoraHacks requirement | Status | Evidence |
| --- | --- | --- |
| **Project description**: who it helps, what you built, what you reused | **Ready to paste** (draft below) | This file + `README.md` |
| **Required demo video** (≤ 2 minutes, task start→finish + one tricky case, public link added with "+ Video") | **User action needed** — script below; cannot be recorded in this headless environment (no physical Android/Windows, microphone or YouTube account) | Demo script below |
| **Code**: public GitHub/GitLab/Bitbucket link, setup/run commands, device, model version, prompt, tool roles | **Repo ready**, **user must push to a public remote** | `README.md`, `docs/ARCHITECTURE.md`, `docs/DECISIONS.md`, `docs/AI_PIPELINE.md`, `docs/TEST_PROTOCOL.md` |
| **Results**: three cases incl. blurry/incomplete/confusing, image + expected + original model answer + final result + corrections + tricky-case Research feedback | **Done** | [`evaluation/RESULTS.md`](../evaluation/RESULTS.md), root [`RESULTS.md`](../RESULTS.md), `evaluation/outputs/qvac-eval.json` |
| Permission-cleared examples, no personal data/private keys | **Done** | Synthetic images from `scripts/generate-eval-images.py`; `.env.example`; repository-hygiene tests |
| Track 01 Everyday apps chosen | **Done** | AURA phone + desktop assistant; `docs/HACKATHON.md` |

## Project blurb (ready for the DoraHacks form)

> **AURA — one visual assistant across your phone and computer (Track 01 ·
> Everyday apps).**
>
> **Who it helps:** everyday people who need to understand an object, a label or
> a document on their phone, and then continue the same task on their computer
> (or the reverse) without losing context or leaking private photos to a cloud
> vision API.
>
> **What we built:** AURA is a local-first visual assistant with three presets
> (Understand, Read, Work) over the real QVAC VisionPsy2-850M model. Photos,
> documents and screenshots are analysed on-device; answers are streamed,
> reviewable and editable with the original model output preserved. Optional
> account sync, one-time QR device pairing, and cross-device handoff carry text
> context both ways; images are uploaded only after per-image confirmation.
> Safe actions are limited to copy text, save an AURA note, and copy a
> single-line suggested command without executing it. The desktop client is
> Electron + React; the mobile client is Expo + React Native; shared Zod
> schemas, prompts, sync conflict logic and QVAC provider live in TypeScript
> packages. Three real on-device evaluation cases—including a blurry label and
> a cropped error screenshot—show original model output, corrections, timings
> and honest failure notes.
>
> **Update path:** Android builds use Expo/EAS with `expo-updates` OTA JS
> updates and QVAC's persistent app-document model cache; the Electron desktop
> app downloads VisionPsy2 once into user data (SHA-256 verified, no model in
> installers) and auto-updates via electron-updater (`latest.yml` feed) while
> keeping conversations and the model cache.
>
> **What we reused:** QVAC SDK 0.27.0 and VisionPsy2-850M (Q4_K_M + Q8_0
> projector, Apache-2.0); Supabase (Auth, Postgres + RLS, private Storage);
> Expo/React Native + EAS Update; Electron + electron-updater; React; Zod;
> Vite/Vitest; standard testing and packaging tools. Synthetic evaluation
> images were authored for this project.

## What each tool did

| Tool / service | Role in AURA |
| --- | --- |
| **QVAC SDK + VisionPsy2-850M** | The only vision model/runtime. Loads local GGUF + mmproj, runs `llamacpp-completion`, streams tokens, records model/runtime/device/latency. No cloud vision API, mocks, or OCR-only path. |
| **Supabase** | Optional Auth (email/password), Postgres with RLS for conversations/messages/attachments/handoffs/runs/devices, RPCs for one-time hashed pairing, device revocation, timestamp-guarded edits, and private Storage bucket with 60 s signed URLs. Edge Function deletes an account server-side. |
| **Expo / React Native** | Android-first mobile app: onboarding, chats, camera/library input, local vision provider, SecureStore, QR pair scanner, handoff inbox, settings. |
| **Electron + React + Vite** | Windows/Linux/macOS desktop app: main-process QVAC engine, narrow preload IPC, local JSON store, safeStorage session handling, explicit screen capture, accessible modals, diagnostics. |
| **Zod + shared TypeScript packages** | Single schema/validation contract, versioned prompts, conversation/edit rules, attachment consent, safe-action policy, sync conflict merge/outbox. |
| **Python + Pillow** | Generates the three original synthetic evaluation images deterministically (`scripts/generate-eval-images.py`). |
| **Vitest, Testing Library, Playwright + Xvfb** | Automated tests (126), desktop Electron smoke (19 checks), reproducible evaluation runner (`scripts/run-evaluation.ts`). |

## Judging rubric mapping (100 points)

| Criterion | Points | How AURA addresses it | Evidence |
| --- | --- | --- | --- |
| Task completion | 40 | End-to-end phone/desktop flow: attach photo/document/screenshot → local VisionPsy2 answer → edit/original → follow-up → optional handoff. 126 automated tests, Electron smoke 19/19, real 3-case model run. | `tests/`, `evaluation/outputs/desktop-smoke.json`, `README.md` |
| What VisionPsy2 contributes | 25 | VisionPsy2 is the sole reasoning engine; versioned honesty/uncertainty prompts, streaming/cancel, real metadata, no fallback model or cloud vision. | `packages/ai`, `docs/AI_PIPELINE.md`, `evaluation/outputs/qvac-eval.json` |
| Repeatability | 20 | Clean npm workspaces setup, pinned SDK/model hashes, `.env.example`, SQL migrations, reproducible evaluation runner and smoke command, documented devices/settings/limitations. | `README.md`, `docs/TEST_PROTOCOL.md`, `scripts/` |
| Difficult cases | 10 | Blurry label (B) and cropped/incomplete screenshot (C); real failures preserved, human corrections and rubric counts shown; no invented numbers/names. | `evaluation/RESULTS.md`, root `RESULTS.md` |
| Demo clarity | 5 | Two-minute storyboard below; README leads with problem, tasks, evidence and gaps. | This file, `README.md` |

**Honest gaps to state in the submission (do not hide):** in the build
environment there was no physical Android device, no Windows host, and no live
Supabase project. Real inference, tests, builds, Linux Electron smoke, Android
JS bundle export, and a successful **EAS cloud preview APK build** were
executed; physical-device install/launch/on-device inference, Windows packaging
and live two-device sync are unverified and documented in
`docs/TEST_PROTOCOL.md` §1/§7 and `docs/POST_HACKATHON.md`.

## Two-minute demo video storyboard (user must record)

Record on real hardware (physical Android + Windows/Linux desktop with Supabase
configured), landscape or portrait clear enough to read the UI, with the public
video link added beside "+ GitHub Repo" on the Build form. Keep it ≤ 2:00 and
show one tricky case from start to finish.

| Time | Shot | Voice-over / on-screen point |
| --- | --- | --- |
| 0:00–0:15 | Both apps beside each other; welcome screen. | "AURA is one local-first visual assistant across phone and computer. It runs QVAC VisionPsy2-850M on the device—no cloud vision API." |
| 0:15–0:40 | **Understand** on the phone: take/choose an object photo, press Send, show loading/local indicator, streamed answer, model/duration chips. | "VisionPsy2 loads locally and describes only what is visible; I can follow up, cancel, or edit while keeping the original." |
| 0:40–1:00 | Tap handoff → tick/leave unticked image consent → send; show it in desktop Handoff inbox and open it; ask a follow-up on desktop. | "Conversation context carries both ways. Images stay local unless I explicitly share this one." |
| 1:00–1:20 | **Read** on the blurry label (Case B) or a real blurred label; show extracted fields, unreadable warning, clearer-image request. | "For blurry documents it extracts only readable values, marks uncertainty, and asks for a clearer image instead of guessing." |
| 1:20–1:40 | **Work** on the cropped error screenshot (Case C): show raw model answer. Then click **Edit answer**, apply correction: remove unsupported "upload progress indicators", note the cropped right edge/Details, ask for an uncropped screenshot with diagnostics. Toggle **View original model output**. | "Here is the tricky case: VisionPsy2 got the error code right but overstated a UI detail and missed the crop. AURA keeps the original and lets me correct it—here is what I asked it to improve." |
| 1:40–2:00 | Show `evaluation/RESULTS.md` metrics/limitations briefly, then end card with repo path and `npm run evaluate` command. | "Three real cases, original outputs, corrections and timings are in RESULTS.md; one command reproduces them. It runs on CPU, so it is slow—that and physical-device testing are our next steps." |

If the physical Android/Windows setup is not available for recording, record
the Linux Electron app honestly, label the environment, and show the real
shared prompt/evaluation outputs — do not imply unverified device flows ran.

## What we'd like VisionPsy2 research to improve

From the three real cases in `evaluation/RESULTS.md`:

1. **Small/overlapping labels:** missed `5V DC`, `REV C`, `A850-24`, `LINK`
   on a clean synthetic board and substituted "blue casing" for a blue PCB.
2. **Cropped/truncated UI reasoning:** on the cropped error screenshot it read
   `E_NETWORK_TIMEOUT` and the timeout message correctly, but claimed "upload
   progress indicators" existed and gave a generic conditional follow-up instead
   of recognising the dialog/"Details" line are cut off and asking for an
   uncropped screenshot.
3. **Blurry document granularity:** on the blurry label it extracted all target
   fields exactly and flagged the unreadable temperature range, but omitted the
   blurred URL line and added filler ("clearly specifies technical
   specifications").
4. **CPU latency:** median 247 s per answer for 98–119 output tokens on 6 shared
   vCPUs (0.63–0.72 tok/s); faster CPU/GPU paths or smaller image-token budgets
   would make everyday interaction practical.

## Submission checklist

- [x] Track 01 Everyday apps selected and documented.
- [x] Code, setup/run commands, device/environment, model version/hashes,
      prompts, tool roles, licence/attribution committed.
- [x] `RESULTS.md` (root summary + `evaluation/RESULTS.md`) with three cases
      (clear, blurry, cropped), embedded images, expected answer, original model
      output, final reviewed result, corrections, timings, metrics, limits.
- [x] Synthetic images authored for the project; no personal data, secrets or
      API keys committed (`.gitignore`, `.env.example`, hygiene tests).
- [ ] **User:** push this repository to a public GitHub/GitLab/Bitbucket remote
      and paste the link into the DoraHacks Build form.
- [ ] **User:** record and upload the ≤ 2 minute demo video (public, no login
      required), including the tricky case and correction, and attach it with
      "+ Video".
- [ ] **User:** install `artifacts/aura-preview-0.4.0.apk` (on-screen result
      sheet + mobile UI pass; or rebuild with
      `npm run eas:build:preview -w @aura/mobile`) on a physical Android device
      via `adb install -r`, verify local inference, confirm a newer preview EAS
      Update is picked up, and run the Screen orb checklist in
      `docs/SCREEN_ORB.md` §5 (allow display over other apps, enable orb, grant
      screen capture, tap over another app, confirm the answer **pops up over
      that app** without switching back to LocalPilot and drags down to close,
      test Copy/Open in LocalPilot, check History, then turn off from
      notification). Verify Windows/live Supabase flows on your own hardware/
      account and add screenshots/results if available (see
      `docs/TEST_PROTOCOL.md` §7); do not claim unverified results in the form.
- [ ] **User:** submit the project on DoraHacks between **2027-01-11 12:00 UTC**
      and **2027-01-17 16:00 UTC**.
- [ ] Optional: Community Reach award — share a public post of someone trying or
      giving feedback, and explain what you learned.
