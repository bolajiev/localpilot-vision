# AURA — Results (VisionPsy Hackathon · Track 01 Everyday Apps)

This is the short results entry point for DoraHacks. The complete report with
full prompts, per-field timings, opinions on limitations and raw artifacts is
[`evaluation/RESULTS.md`](evaluation/RESULTS.md) and
[`evaluation/outputs/qvac-eval.json`](evaluation/outputs/qvac-eval.json).

- **Hackathon:** VisionPsy Hackathon: Build Agents That See — Track 01 ·
  Everyday apps.
- **Model / runtime:** QVAC `VisionPsy2-850M` (Q4_K_M imatrix GGUF + Q8_0
  vision projector), `@qvac/sdk@0.27.0`, local `llamacpp-completion`, CPU.
- **Device / platform:** Linux x86_64 VPS, 6 vCPU AMD EPYC, ~11.7 GiB RAM,
  Node 22.23.5 (CPU-only; no Windows or physical Android device was available).
- **Run:** 2026-12-19, committed runner `scripts/run-evaluation.ts`, one model
  load (18.3 s) + three cases total 12 m 12 s; all outputs at
  `temperature: 0`, `repeatPenalty: 1`, `reasoningBudget: 0`.
- **Images:** all three are **original synthetic illustrations** generated for
  this repo by `scripts/generate-eval-images.py` (no personal data, third-party
  assets, or real accounts; free to reuse with this repo). Each case image is
  embedded below and under `evaluation/cases/`.

## Three cases at a glance

| Case | Image | Expected | Original VisionPsy2 output | Final reviewed result | Correction? |
| --- | --- | --- | --- | --- | --- |
| **A** Clear dev board (Understand) | ![AURA DEV BOARD synthetic illustration](evaluation/cases/case-a-clear-component.png) | Identify blue PCB labelled AURA DEV BOARD / MODEL A-850 / 5V DC / REV C; MCU 32-BIT A850-24, USB-C, PWR/STAT/LINK LEDs, yellow pin headers, red RESET button, CE mark; state what specs cannot be determined. | Labelled "AURA DEV BOARD" model A-850, "blue casing"; MCU (32-BIT), USB-C, PWR, STAT, CE, yellow pins, red button; notes digital illustration style; says exact model/component specs cannot be determined. | Human-reviewed edit: **blue printed circuit board (PCB)**; add `5V DC`, `REV C`, `A850-24`, `LINK`, `RESET`; clarify visible model marking vs unknown specs. Original preserved in AURA. | **Yes** — 1 inaccurate descriptor ("casing"), 10/14 ground-truth items; 247.3 s |
| **B** Blurry product label (Read) | ![NOVA ELECTROLYTICS blurry synthetic label](evaluation/cases/case-b-blurry-label.png) | Extract NOVA ELECTROLYTICS, ALUMINIUM ELECTROLYTIC CAPACITOR, 220 µF, 25 V, LOT 4471-B, EXP 09/2027; mark blurred temperature range/URL as unreadable and ask for a clearer image; never guess. | NOVA ELECTROLYTICS aluminium electrolytic capacitor; 220 µF, 25 V, lot 4471-B, expiry 09/2027; flags temperature range as unreadable/cut off; asks for clearer image for critical values. | **Accepted without factual correction**; optional note to also mention the blurred/cut-off URL line and cropped edge. | **No** — 6/6 target fields exact, 0 invented values; 215.2 s |
| **C** Cropped error screenshot (Work) — *difficult case* | ![Atlas Sync cropped upload error synthetic screenshot](evaluation/cases/case-c-cropped-error.png) | "Upload failed" dialog with E_NETWORK_TIMEOUT while sending upload-queue.json; Retry & Cancel; dialog/Details line cut off at right edge; "3 files waiting to upload"; safe next step; ask for uncropped screenshot; do not claim action performed. | "Upload failed" dialog, red exclamation mark, E_NETWORK_TIMEOUT, timeout sending upload-queue.json; Project Files with "notes.txt" and "budget,"; claims "upload progress indicators"; notes missing diagnostics/file details; suggests retry/cancel; generic conditional follow-up; does not claim action. | Human-reviewed edit: remove **"upload progress indicators"**, cite visible **"3 files waiting to upload"** notice and "Atlas Sync — Workspace"; state dialog/**"Details"** line are cut off and file rows partly hidden; replace generic ending with targeted request for an **uncropped screenshot with Details expanded**; safer next step (check connection before retry/cancel). Original preserved. | **Yes** (difficult case) — 1 overstated claim, missed crop, generic follow-up; 6/9 visible facts; 250.1 s |

Exact original prompts, full raw outputs, expected-answer rubric, uncertainty
handling and per-case improvement notes are in
[`evaluation/RESULTS.md`](evaluation/RESULTS.md).

## What VisionPsy2 saw → what AURA did → what happened next (Case C)

1. **Saw:** the cropped error dialog and file list described above (raw output
   above, unedited).
2. **AURA used it:** stored as `content` + `originalContent` with model, runtime
   (`@qvac/sdk@0.27.0`), device and duration on the answer card; enabled human
   **Edit answer** while preserving the original for comparison, and allowed
   copying/saving the reviewed answer only through explicit confirmed actions
   (never executing suggested commands).
3. **Next / correction:** the reviewer edited the answer exactly as in the
   "Final reviewed result" column; the original stays viewable via **View
   original model output** and sync conflict handling never lets an older edit
   overwrite a newer human edit.

## Real metrics (3-case sample; not a general accuracy claim)

| Metric | Result |
| --- | --- |
| Task completion | 3/3 answers produced locally, within word limits (61/110, 57/130, 91/120); expected-answer rubric **9 pass / 1 partial / 1 fail** of 11; **2 of 3** needed human correction |
| Correct key observations | A **10/14**, B **6/6**, C **6/9** → **22/29** on the checklist (hand-scored small sample) |
| Unsupported claims / hallucinations | **2** across 3 responses (A "blue casing", C "upload progress indicators"); **0** invented numbers/dates/codes/names |
| Uncertainty detection | **2 clear** (A, B) + **1 partial** (C); none absent |
| Human correction rate | **2 of 3** responses corrected (A, C); B accepted as-is |
| Median inference time | **247,311 ms** (A 247.3 s, B 215.2 s, C 250.1 s; TTFT 92.3 / 72.6 / 76.3 s; 0.63–0.72 tok/s; 98–119 tokens) |
| Model load time | **18,271 ms** |
| Sync completion rate / failed handoffs | **Not measured (N/A)** — no live Supabase project or second device here; covered by unit/static tests only; no percentage or "0 failures" claimed |

## What might still go wrong (generalisation limits)

- Only **three synthetic, English, clean-style cases** authored by this team;
  real photos, handwriting, glare, rotation, dense or non-English documents are
  untested.
- The model missed small/partly overlapped labels (A), did not recognise the
  crop/truncated Details line or ask a targeted follow-up (C), and added one
  unsupported descriptor in A and one overstated UI claim in C.
- CPU-only inference on this shared 6-vCPU VPS is slow (median ~4.1 min/answer);
  optimized hardware/GPU behavior and the 490M fallback were not benchmarked.
- Physical Android install/on-device inference, Windows packaging and live
  Supabase pairing/handoff/revocation/account deletion were not executable in
  this environment; see `docs/TEST_PROTOCOL.md` for what ran and the manual
  verification protocol.

## What we'd like VisionPsy2 Research to improve

1. Read small/overlapping labels fully and avoid substituting an object noun
   ("casing" vs blue PCB).
2. Detect image-edge cropping/truncated UI text and ask a targeted follow-up for
   an uncropped screenshot with Details expanded instead of generic "more
   details".
3. Keep UI claims strictly grounded ("3 files waiting to upload" is visible;
   "upload progress indicators" is not) and mention all unreadable label lines.
4. Improve CPU/GPU throughput so local vision answers are interactive for
   everyday use.

## Reproduce / verify

```bash
npm install --legacy-peer-deps
# place the two GGUF files in .models/ (hashes in README.md)
npm run verify                 # lint, typecheck, 106 tests, desktop build + mobile typecheck
npm run evaluate -- --dry-run  # resolved model/prompts
npm run evaluate               # real 3-case run (~12 min CPU in this environment)
npm run smoke:desktop          # 16/16 Electron checks under Xvfb (after build)
```
