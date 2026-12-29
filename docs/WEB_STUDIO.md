# LocalPilot Vision — Web Studio

A small interactive web-design studio for the LocalPilot Vision marketing site. It lets you reshape all five pages yourself — rewrite copy, remove sections, add or remove boxes, reorder layers, preview desktop or mobile — then download a clean image and the edited copy to hand back for the next round.

**Live (hosted on Vercel):** <https://localpilot-vision-studio.vercel.app>

**Local:** `npm run dev:studio` → <http://localhost:5174>

```bash
# development (opens a local Vite server)
npm run dev:studio

# production build (output: apps/studio/dist)
npm run build -w @aura/studio

# preview the production build
npm run preview -w @aura/studio
```

The studio is `apps/studio/` (React + Vite + `html-to-image`). It uses the Daylights Optics fonts from `design/daylights-optics/fonts/` and the actual app screenshots in `design/daylights-optics/marketing/`. No backend, account or network service is used; edits are saved in this browser's `localStorage` (`lp-web-studio-v1`).

## Hosting on Vercel

- **Project:** `localpilot-vision-studio` (team `bolaji7773s-projects`) · production: <https://localpilot-vision-studio.vercel.app>
- **Root Directory:** `apps/studio` — the app is self-contained: the six screenshots live in `apps/studio/src/assets/img/`, the two OFL fonts in `apps/studio/src/assets/fonts/`, and `apps/studio/tsconfig.json` no longer extends the monorepo base. `apps/studio/vercel.json` pins the Vite framework, `npm run build` and `dist`; `apps/studio/.vercelignore` excludes local build/cache folders.
- **Deploy / redeploy:** `cd apps/studio && vercel deploy --prod --yes --project localpilot-vision-studio --create-if-missing` (Vercel CLI 69.4.0, already authenticated on this server as `bolaji7773`). Deployments are manual CLI production deploys; Git auto-deploy is not connected.
- **Hosted verification (29 Dec 2026):** production URL returned HTTP 200; Playwright against the live site confirmed 5 pages, loaded fonts and screenshots, localStorage copy edit, Reset, PNG export (desktop 2160×4125 / mobile 860×6726), JSON export, and zero console errors or failed requests.
- The local dev server for this turn is `npm run dev:studio -- --host 0.0.0.0` (port 5174).

## The five pages

| Page | What it contains |
| --- | --- |
| **Home** | Daylights promise hero, three “what it does” boxes, Field notes split story, three-step “how it works”, live-OTA CTA band |
| **Mobile** | Viewfinder hero with phone image, observation-sheet split, feature boxes, screen-orb steps, phone CTA |
| **Desktop** | Desktop hero, Assistant home split, workspace boxes, local-model steps, “PC release next” CTA (honest about 0.1.1 still being the previous UI) |
| **Privacy** | “Your frames stay yours.” hero with signet graphic, three promise boxes, FAQ-style list, privacy CTA |
| **Download** | Phone-first hero, Android / Windows / Linux platform cards with real links, pre-install notes, closing CTA |

All copy is intentionally short and plain so you can trim it further. Every page uses the same minimal system: paper canvas, ink rules, Bricolage Grotesque display, Instrument Sans body, signal orange for capture/primary, cobalt for understanding/links.

## What you can do

### Edit words directly on the page
Click any text — headline lines, eyebrows, paragraphs, button labels, nav/footer labels, box titles/bodies, FAQ questions, notes — and rewrite it. **Enter** commits a heading/label; **Esc** cancels; paragraph fields accept multiple lines and commit when you click elsewhere (or **Ctrl/Cmd + Enter**). Paste is stripped to plain text.

### Remove, restore and reorder sections
- Hover a section on the canvas → a small control pill appears at the top-right with a media picker (for hero/split), **move up**, **move down** and **remove**.
- Or use **Layers** in the sidebar. Removing a section hides it without deleting it; hidden layers stay in the list with a crossed-eye icon and can be restored with one click.
- Reorder with the up/down arrows in either place. Section order is the page order.
- **Add section** in the sidebar appends one of: Box writeups, Split story, CTA band, Hero. New sections have starter placeholder copy.

### Edit boxes and their writeups
- **Remove** any box with its small × button (top-right of cards/steps/platforms, far right of FAQ rows).
- **Add box / Add step / Add platform / Add question** appears under the grid/list in edit mode and appends an editable box.
- Every box has editable kicker, title and body; platform cards also have an editable action label (the link target stays the real download/update link).
- Split sections have editable bullet points with **+ Add point** and per-point × controls.

### Switch page and width
- Sidebar **Pages**: Home, Mobile, Desktop, Privacy, Download.
- Top bar **Desktop / Mobile** toggle: renders the same content at **1440px** or **430px** wide using container queries. Mobile stacks the hero, sections, boxes and footer; the nav collapses to brand + CTA.
- The canvas scales to fit the workspace; the caption shows the real width and zoom.

### Preview mode
Click **Preview**: the sidebar, section pills, remove buttons and add buttons disappear, the canvas expands, and the page is interactive (links work, internal nav links move between pages without leaving Preview). A small floating bar lets you switch width, return to Edit, or download the clean PNG. Escape back via **Edit**.

### Exports and handoff
- **Download PNG** — renders the current page at full length without any studio controls, hover outlines or add/remove buttons. Desktop exports at 1440 CSS px × 1.5 pixel ratio (2160px wide); mobile at 430 CSS px × 2 (860px wide). File name: `localpilot-<page>-<desktop|mobile>.png`.
- **JSON** — downloads the complete editable site state (`format: "localpilot-web-studio"`, `activePageId`, `viewport`, `site` with all five pages, hidden sections, boxes and copy). File name: `localpilot-web-studio-<page>.json`.
- **Copy brief** — copies a short markdown summary (page, preview width, section order, hidden sections, box counts/titles, media) to the clipboard.
- **Import** — loads a JSON export back into the studio so you can continue from any round.

**Suggested loop with me:** edit freely → **Download PNG** + **JSON** (and optionally **Copy brief**) → send the PNG, the JSON, and a short note like “home: remove Field notes, shorten the title” → I apply the changes to the studio defaults / source and send the next build.

### Safety net
- **Reset** restores all five pages to the original studio content (asks for confirmation first). It does not touch downloaded files.
- Edits autosave in this browser; refreshing keeps them. Private windows/cleared storage start from defaults.
- No undo stack yet — use Reset, or keep downloaded JSON checkpoints before large rearrangements.

## Limits / honest notes

- This edits the **design and copy** of the marketing pages, not the Android/desktop app itself.
- PNG export uses the browser's DOM-to-image renderer; if a font or image fails to inline (rare), try again or reload. Images/fonts are same-origin, so no network fetch is needed at export time.
- The desktop hero and some cards intentionally keep public-release honesty: the Android preview OTA is live, while desktop Daylights is deferred and public desktop `0.1.1` remains the previous UI.
- Mobile store/store-size art is not generated here; this studio exports marketing-page images. (Mobile store frames remain in `design/daylights-optics/marketing/store-mobile-*.png`.)
- No real-time multi-user collaboration, comments, undo history, drag-to-reorder or custom color editing. Reorder is arrow-based; palette is fixed to Daylights.

## Source map

| Path | Purpose |
| --- | --- |
| `apps/studio/src/site.ts` | Initial five-page site data, types, section/box factories, JSON validation, brief generator |
| `apps/studio/src/App.tsx` | Studio shell: pages, layers, viewport, preview mode, persistence, PNG/JSON/brief/import/reset |
| `apps/studio/src/components/SitePage.tsx` | Renderers for nav, hero, split, boxes (cards/steps/platforms/list), CTA, footer, inline edit controls |
| `apps/studio/src/components/Editable.tsx` | Click-to-edit primitive (commit on blur, plain-text paste, Esc cancel) |
| `apps/studio/src/styles.css` | Studio chrome + website design system + container-query mobile layout + export state rules |
| `apps/studio/src/media.ts` | Local image imports/mapping from `src/assets/img/` |
| `tests/web-studio.test.ts` | Site data, factories, validator and brief checks |
| `docs/ui-audit/studio/` | Reference screenshots (`studio-editor-home.png`, `studio-mobile-page.png`, `studio-preview-home.png`, `studio-preview-mobile-page.png`, `export-home-desktop-preview.jpg`) |
