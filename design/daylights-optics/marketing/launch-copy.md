# LocalPilot Vision — Daylights Optics launch copy

> **See it. Know it. Keep it local.**

## One-liner

A private visual instrument for your phone and computer: point at anything, read a clear answer, and keep every frame on your own device.

## Short descriptions

- **Store subtitle (≤ 80 chars):** Private visual assistant — scan, read, keep it local.
- **Play Store short description (≤ 80 chars):** Snap it, scan your screen, get a local answer. Your frames stay yours.
- **GitHub description:** Local-first visual assistant for Android and desktop — Daylights Optics design, real on-device VisionPsy2 inference, floating screen orb and capture-first History.

## Long description

**See it. Know it. Keep it local.**

LocalPilot Vision is a private optical instrument for everyday life. On your phone it opens as a daylight viewfinder: take a photo, choose an image from your library, or let the floating screen orb read what is in front of you in another app. On your computer it sits in the tray as a small lens you can click over any window, and a full workspace for deeper sessions.

Every answer is produced by **VisionPsy2-850M running locally** through QVAC. No cloud vision API is called. Your captured frame stays visible as evidence beside the answer, and the answer is marked *Kept local* because that is where it was read.

**What you can do**

- **Capture what you see.** A tactile shutter, a library picker, or the screen orb over any app.
- **Read an observation sheet.** The answer is set like a field note, with the captured frame pinned at the top. Copy it, edit it, or keep the original model output for review.
- **Ask a follow-up.** Reuse the same capture for a clearer explanation without retaking the photo.
- **Keep a contact sheet.** Every observation lands in History as a frame with its source image, answer and status, stored on your device.
- **Move between phone and computer.** Link devices with a QR code; send a session as text context, and only share an image when you explicitly tick it.
- **Stay in control.** Suggested commands are copied only — never run. Notes stay inside app data. Clearing local data removes sessions and photos from the device.

**Daylights Optics**

A design built around an optical instrument, not a chatbot dashboard. Paper for thinking, ink for evidence, signal orange for capture and cobalt for understanding. The aperture closes to scan and opens with the answer. Light is the default; Night Optics keeps the same signal colours after dark.

**Honest notes**

- VisionPsy2-850M is not bundled with the desktop installer. It downloads once (about 550 MB) and is cached for future updates.
- The Windows preview installer is unsigned, so SmartScreen may ask you to confirm.
- Local vision works offline after the model is cached. Linking devices and sending handoffs require optional sync, which is text-only by default.
- Android screen orb and on-device overlay need the Android build; physical-device and Windows-native verification notes live in the repository.

## Launch post — short

**LocalPilot Vision now wears Daylights Optics.**

See it. Know it. Keep it local.

We rebuilt the Android app and desktop workspace around one idea: a private optical instrument, not a dark AI dashboard.

- A daylight viewfinder with a tactile shutter and one-tap screen orb.
- Answers that arrive as observation sheets — captured frame always pinned, answer marked *Kept local*.
- History as a contact sheet of every observation.
- A floating lens on your desktop, with a compact field-notes card that keeps the captured screen visible as proof.

Real VisionPsy2-850M inference runs on your device. No cloud vision call.

Desktop preview + Android build: https://github.com/bolajiev/localpilot-vision

#LocalFirst #VisionPsy #DaylightsOptics

## Launch post — long

**We gave our local visual assistant a daylight instrument instead of another AI dashboard.**

Most AI apps look the same: dark grey cards, a glowing orb, a chat box. LocalPilot Vision does something simpler — you point it at something, it reads it, and it keeps the evidence.

**Daylights Optics** is our new design language across Android and desktop:

- **Paper, ink, orange and cobalt.** Orange is only for capture and scan. Cobalt is only for answers and understanding. The roles never swap.
- **The viewfinder is the hero.** On the phone, a daylight viewfinder replaces the big circular Lens/Shazam clone. The shutter is a tactile orange bar; the screen orb is one floating lens over other apps.
- **Evidence is always visible.** The desktop field-notes card pins the captured screenshot beside the answer. Every mobile result opens with its evidence print. History is literally a contact sheet.
- **Aperture motion with a job.** The iris closes when you press, turns while the local model reads, and opens with the answer. Nothing animates just to look busy, and reduced-motion removes it.
- **Local is a stamp, not a slogan.** *Kept on this device* appears because VisionPsy2-850M runs locally through QVAC. Sync is optional; images are uploaded only when you tick them for a handoff.

Under the new surface, everything real is still real: local inference, editable answers with the original preserved, phone ↔ desktop handoff, safe copy/note actions, session storage and cleanup, and the slim desktop runtime.

**See it. Know it. Keep it local.**

Star / download: https://github.com/bolajiev/localpilot-vision

## Release notes — Daylights Optics (draft, when published)

**LocalPilot Vision 0.1.2 — Daylights Optics**

- New Daylights identity shared by desktop and Android: paper/ink surfaces, signal orange capture, cobalt answers, Bricolage Grotesque + Instrument Sans bundled locally.
- Desktop home rebuilt around a single viewfinder stage and orange shutter bar; light is now the default with Night Optics available in Settings → General.
- Capture intake, result view, History and Activity rebuilt as observation sheets and a contact sheet.
- Floating orb redesigned as a Daylight lens; screen chat is now compact Field notes with the captured frame pinned as proof, a rotating aperture while reading and a paper-first answer style. All quick-scan, follow-up, drag, retry, Esc/Stop and non-focus-stealing behavior is unchanged.
- Android: viewfinder home, observation-sheet results, 2-column contact-sheet History, instrument-style Settings, floating lens orb and native result sheet. All local inference, screen-scan, sync, updates and storage controls are unchanged.
- Android icon, adaptive icon and desktop app icon/tray mark updated.
- No model, sync, storage or safety behavior changed.

> Status: the Android Daylights preview OTA is live for the installed preview app (`0.1.0`–`0.4.0` runtimes; JS-only, so the new icon/native overlay palette await an APK rebuild). The public desktop release (`desktop-v0.1.1`) remains the previous UI until the desktop Daylights build is approved and published.

## Social snippets

**X / Mastodon (≤ 280 chars):**

LocalPilot Vision now wears Daylights Optics.

Paper, ink, signal orange for capture, cobalt for answers. A viewfinder instead of a chatbot, evidence pinned beside every answer, and real local VisionPsy2 inference on your phone + desktop.

See it. Know it. Keep it local.
https://github.com/bolajiev/localpilot-vision

**LinkedIn:**

We just redesigned LocalPilot Vision around a simple idea: a private optical instrument should look like one. Daylights Optics replaces the dark dashboard with a daylight viewfinder, observation sheets, a contact-sheet History and a floating field-notes lens on desktop. Orange means capture, cobalt means understanding, and "Kept on this device" is a real status because VisionPsy2-850M runs locally. Open source preview: https://github.com/bolajiev/localpilot-vision

## Boilerplate

LocalPilot Vision is an open-source, local-first visual assistant for Android and desktop. It uses QVAC VisionPsy2-850M for on-device image understanding, keeps captured frames beside every answer, and supports optional text-first handoff between phone and computer. Built for the VisionPsy Hackathon (Track 01 · Everyday apps).
