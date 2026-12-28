# Review — launch-film

## Creative calls

- **Built:** one linear "promise → capture → scan → proof → archive → end card" film on the Daylights palette. The cuts are performed by solid orange / cobalt / ink shutter bars that slide across the frame, so the cut itself uses the signal colours. Display type does the talking (Bricolage Grotesque), while product proof is the actual app screens: real Electron Assistant home and contact sheet, actual QuickPopup renderer output pinned over the dialog scene, and the implemented mobile UI renders for the viewfinder, observation sheet and contact sheet.
- **Not built:** an explainer with voiceover (no TTS source here), a feature-by-feature walkthrough, or a fake cursor-led demo that would imply interactions the product does not have. The desktop focus ring + ripple are explanatory highlights over a real screenshot, not simulated clicks.
- **Storyline chosen:** the brand-promise hook wins because the redesign is the news; the product screens are evidence for the claim, not a UI tour.
- **Sound:** no music bed or effects. HeyGen auth is not signed in and local BGM/TTS engines are not installed. Per `media-use`, no synthetic chain was improvised. The film is 24.8 s, so `check` warns `film_silent`. Add a track by signing in (`npx hyperframes auth login`), resolving a `bgm` bed, then placing it as `<audio id="music" data-start="0" data-volume="…">` in `index.html` and re-rendering; optionally add one soft whoosh/riser for wipes via the effects lane.
- **Warnings kept on purpose:** `timeline_track_too_dense` (root holds six scene hosts + five shutter wipes by design); `film_silent` (no source, documented above). All contrast, layout, motion, runtime, font and line-read checks are clean.

## What was checked

- `hyperframes check --json`: **ok true**, 0 lint/runtime/layout/motion/contrast/craft errors. Remaining warnings: `timeline_track_too_dense` and `film_silent`.
- Contact sheet (`review-beats-*.jpg`), seam strips, phone-width sheet from `snapshot --review` inspected. After the review pass, scene entry timings were shifted earlier so each scene is already revealing content when its shutter wipe clears; the History scene's colliding callout tag and two-line badge were removed; the Field notes backdrop was darkened after its background headline fought the left copy.
- Delivery render (HyperFrames 0.10.68, `--quality looks`): **10.8 MB**, **24.8 s**, **744 frames**, 1920 × 1080, 30 fps, H.264 High, yuv420p, ~3.66 Mbps, no audio stream; rendered in 10 m 57 s (software GPU). `ffmpeg -f null` decode clean. 12 frames decoded from the encoded MP4 and inspected in `qa/contact-sheet.jpg`; individual stills in `qa/frame-*.jpg`; poster `thumbnail.jpg` from 23.2 s.
- `hyperframes audio launch-film.mp4 --json`: `no audio stream` (expected; silent delivery).

## Weakest shot / next change

- The Field notes backdrop is a dimmed illustrative dialog rather than a real screen recording; with more time, record a real desktop dialog under Xvfb and rerun the overlay capture. The end card has no motion after ~1.2 s besides the held composition; a subtle light sweep on the mark would help if music is added.

## After render

- File: `launch-film/launch-film.mp4` — 11,347,365 bytes · 24.800 s · 1920 × 1080 · 30 fps · H.264. Sound: **none** (measured: no audio stream; visual timing verified from decoded frames). SHA-256 `3520b588702cad3e16ffafe3ded331bf4290c9417bbacd228ef9e4da9c9651be`.
