# Launch film — LocalPilot Vision · Daylights Optics

## Brief

- **Format:** 1920 × 1080, 30 fps, 24.8 s, silent (no music source signed in / installed; see REVIEW).
- **Audience:** developers, designers and everyday users who saw a generic dark AI app and need to understand what LocalPilot Vision is in one watch.
- **Promise:** *See it. Know it. Keep it local.* A private optical instrument — not a chatbot.
- **Source assets:** actual Electron captures (`assets/img/desktop-home.png`, `desktop-history.png`), actual QuickPopup renderer output pinned over the app mock (`assets/img/field-notes-overlay.png`), Daylights mobile UI renders from the implemented design boards (`mobile-home.png`, `mobile-result.png`, `mobile-history.png`), brand mark and bundled OFL fonts.

## Beat sheet

| Scene | Window | Picture | Text | Why it exists |
| --- | --- | --- | --- | --- |
| `scene-opening` | 0.0–4.0 s | Paper grid, rotating sight rings, Daylight Sight mark lands; three display lines rise through masks; orange/cobalt role cue. | *See it. / Know it. / Keep it local.* · A private instrument for what you see. · Kept on this device. | Hook: brand promise as a performed title, not a dashboard. |
| orange shutter wipe | 3.85–4.15 s | Full-frame orange bar enters from left, exits right. | — | The colour of capture acts as the cut. |
| `scene-phone` | 4.0–8.2 s | Daylights viewfinder home rises in on the right, slight parallax, floating “Screen orb” tag lands. | *A viewfinder, not a chatbot.* · Point. Tap the orange shutter. Read it on this phone. · three ruled capability rows. | Shows the capture object and names the category shift. |
| cobalt wipe | 8.05–8.35 s | Cobalt bar. | — | Colour of understanding carries us to desktop. |
| `scene-desktop` | 8.2–12.4 s | Real Electron Assistant home enters; an orange focus ring isolates the instrument viewfinder; click ripple fades on the Quick scan bar; “Quick scan” caption lands. | *Your screen, explained.* · Click Quick scan. Field notes open over your app. · Quick scan · anywhere · Kept on this computer. | Establishes the full workspace, then isolates the one action. |
| ink wipe | 12.25–12.55 s | Ink bar. | — | Drops into the dark overlay world. |
| `scene-notes` | 12.4–16.8 s | Dimmed app dialog behind; actual Field notes card slides in from the right with pinned proof tile and answer; tags land. | *The frame stays pinned as proof.* · Multi-turn answers over any app. The captured screen stays as proof. · Captured screen pinned · Kept on this computer. | Proof beat: evidence never hidden, answer readable. |
| orange wipe | 16.65–16.95 s | Orange bar. | — | Return to paper archive. |
| `scene-history` | 16.8–20.8 s | Mobile observation sheet and real desktop contact-sheet window enter as layered prints; parallax drift. | *Every observation becomes a field note.* · Evidence, answer and edit history stay together on your device. · Kept on this device · Phone ↔ desktop · text only. | Shows where work goes: contact sheet + handoff, with consent-minded copy. |
| ink wipe | 20.65–20.95 s | Ink bar. | — | Final curtain to paper. |
| `scene-end` | 20.8–24.8 s | Mark lands with expanding pulse, wordmark wipes in, cobalt tagline, rule draws, CTA buttons + repo URL rise, local/OS footer. | *LocalPilot Vision* · *See it. Know it. Keep it local.* · Download for desktop · Get the Android app · github.com/bolajiev/localpilot-vision · VisionPsy2-850M runs locally · No cloud vision call · Android · Windows · Linux. | Payoff + real call to action, held ≥1.8 s. |

## Rules

- Product screens are real UI; no invented buttons or fake data beyond the clearly sample receipt/plant/care-label/dialog imagery used in the board UI.
- Mobile visuals are design renders from the implemented Daylights interface, not device captures; desktop beats use actual Electron captures or actual renderer output.
- Text stays inside 80% title-safe region; body-like captions ≥ 28 px at 1080p except clearly marked small colophon/footer texture.
- One motion idea: apertures/rings rotate slowly, content enters through masks or physical slides, orange/cobalt/ink shutters carry cuts. No bounce on content, no ambient confetti.
- Reduced-motion note: the video itself is fixed-timeline; the product's own reduced-motion behavior is documented in `docs/DESIGN_SYSTEM.md`.

## Audio

No music source is available in this environment (HyperFrames auth not signed in, MusicGen/Kokoro not installed). Per `media-use`, the film ships silent with the exact place and method to add a track noted in REVIEW.md.
