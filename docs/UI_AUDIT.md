# Mobile UI/UX Quality Audit & Redesign

> **Historical note:** this audit describes the previous monochrome design. The current identity is **Daylights Optics** (`docs/DESIGN_SYSTEM.md`, `design/daylights-optics/`): paper/ink, signal orange for capture, cobalt for answers, Bricolage Grotesque + Instrument Sans, viewfinder home, observation sheets, contact-sheet History and Field notes overlay.


Scope: the existing Expo / React Native app in `apps/mobile` (all screens,
components, theme and app shell; ~6,000 source lines before the audit).
The initial redesign preserved business logic in `useAuraMobile` and
`services/*`; the follow-up in §7.1 intentionally tuned UI copy/layout and the
mobile inference/history budget (no new native modules, OTA-compatible).

Rendered evidence (final build `0.2.0`):

- [`before-after.png`](ui-audit/before-after.png) — baseline vs redesigned
  Welcome, Conversation and Settings.
- [`ui-audit/screens/`](ui-audit/screens/) — 23 screenshots at 390×844 @2x
  (780×1688 PNG) from the initial redesign pass.
- Note: earlier mobile screenshots label the product AURA; visible mobile copy
  was later aligned to LocalPilot Vision with an integrated bottom tab bar
  (commit `89e2a10`) and then restructured into the capture-first
  Assistant / History / Settings companion — see
  [docs/MOBILE_COMPANION.md](MOBILE_COMPANION.md) and
  [`ui-audit/mobile-control/`](ui-audit/mobile-control/). The `0.3.0` Android
  Screen orb cards, setup sheet states and follow-up/settings interaction
  renders are in [`ui-audit/mobile-screen-orb/`](ui-audit/mobile-screen-orb/)
  and documented in [docs/SCREEN_ORB.md](SCREEN_ORB.md). The follow-up `0.4.0`
  pass removes Recent results, the Photo/Document/Screen tag control and the
  boxed chat/result cards in favour of an open editorial layout plus an
  on-screen answer sheet; 18 updated renders are in
  [`ui-audit/mobile-orb2/`](ui-audit/mobile-orb2/).
- [`ui-audit/simplified/`](ui-audit/simplified/) — 10 screenshots from the
  everyday-user simplification follow-up: Welcome, Chats empty/list, Chat
  empty/photo-ready/answer/streaming, Settings, Settings loading, and the
  delete confirmation sheet.
- [`mobile-design-system.test.ts`](../tests/mobile-design-system.test.ts) —
  9 static regression tests that lock the design-system invariants, plus 3 OTA
  config/publisher tests in [`mobile-ota.test.ts`](../tests/mobile-ota.test.ts)
  and 4 everyday-chat/inference-budget tests in
  [`mobile-ux.test.ts`](../tests/mobile-ux.test.ts).

## 0. How screenshots were produced (and what they are not)

- **Expo Simulators (EAS Simulator) was checked first** with the project token:
  `eas simulator:availability --json` returned
  `{"available": false, "accountName": "lintonsui"}`. Expo Simulators requires a
  paid EAS plan, so no remote Android emulator could be started. No local Android
  SDK/device is attached to this Linux host either.
- Screenshots were rendered from the **actual React Native components** through a
  temporary `react-native-web` preview harness (`react-native-web@0.22`,
  Vite dev server, headless Chromium at 390×844 @2x), with the real Ionicons
  glyph map/font and faithful mock controller data (real evaluation outputs
  included). The harness lives outside the product (temporary, gitignored) and
  no product code branches on web.
- The same components type-check, prebuild with the QVAC config plugin, export
  with `expo export --platform android`, and build as a real EAS preview APK
  (see §7). Native pixel rendering, keyboard animation feel, font loading timing
  and gesture behavior still require a physical-device pass — the RN Web harness
  is a high-fidelity layout/visual/interaction check, not a native device test.
- The app remains a **deliberate dark monochrome brand** (the desktop client
  mirrors it with dark ink + light paper themes); no light-mode switch was added
  on mobile because `userInterfaceStyle` is intentionally `dark`.

## 1. Baseline audit (commit `91dd3df`)

Measured with the same grep rules as the Expo design-system audit, over
`apps/mobile/src` + `App.tsx` (5,985 source lines, excluding `theme.ts`):

| Category | Before | Reading |
| --- | --- | --- |
| Hardcoded hex colors outside theme | 3 | 0.05 / 100 SLOC — but many raw `rgba()` values (30+) were hardcoded in components |
| Raw `fontSize:` literals | **143** | 2.39 / 100 SLOC — **systemic**, ~20 distinct sizes (10.5, 11.5, 12.5, 13.5, 14.5, 16.5, 17, 18, 19, 20, 21, 22, 27, 32) |
| Raw spacing literals (padding/margin/gap) | **198** | 3.31 / 100 SLOC — **systemic**, off-grid values 5, 6, 7, 9, 10, 11, 13, 14, 15, 18, 22, 26, 30 |
| Raw `borderRadius:` literals | **55** | 0.92 / 100 SLOC — drifting (3, 7, 9, 10, 11, 14, 16, 20, 24) |
| Legacy shadow props (`shadow*` / `elevation`) | 5 | Toast only (against `boxShadow` guidance) |
| Raw `<Text>` usages outside a primitive | **188** | 3.14 / 100 SLOC — no typography component/ramp |
| `<Modal>` implementations | 3 | ConfirmSheet + HandoffSheet + PairScanner each duplicated backdrop/sheet/scroll |
| `Touchable*` / emoji / gradients | 0 | Good baseline |

### Named anti-patterns identified (from Expo native-slop audit)

1. **Everything's a Card / nested cards** — every section and row was wrapped in
   a bordered, rounded `Card` (Settings had 6 stacked cards; Devices nested
   cards inside sections; the empty chats card contained preset cards; sheets
   contained cards). 1px borders outlined almost every container.
2. **Letter/typo iconography** — brand mark was a letter "A", preset marks were
   "U/R/W", chevrons were text `›`/`‹`, close was `×`, check was `✓`; the tab bar
   had text labels only inside pill containers. No icon family.
3. **Cluttered conversation header** — badges (`UNDERSTAND`, `TEXT SYNC ON`,
   `LOCAL ONLY`) plus `Sync text` and a wrapping `Send to device` button crowded
   into two header rows; the preset was shown twice (badge + PresetBar).
4. **Composer wall** — attach buttons above the input, a second hint line, and a
   full-width `Ask AURA locally` button made the composer very tall; disabled
   primary state was low-contrast grey-on-grey.
5. **Custom X-button sheets / centered confirm modal** — three bespoke sheets
   lacked a consistent handle/header/footer system; no safe-area bottom inset;
   HandoffSheet/PairScanner relied on a small 36px `×`.
6. **Text-only pill tab bar** — custom rounded pills with no icons, no active
   icon state, no badge treatment consistent with the rest, and bottom padding
   that did not account for gesture insets (`SafeAreaView` from core RN).
7. **Typography/spacing drift** — raw sizes and odd spacing throughout, heavy
   uppercase badges, tiny 11.5px metadata as the dominant secondary style.
8. **Unclear states** — OTA/model/sync states were prose-heavy inside cards;
   empty/loading/error states existed but shared the same card treatment; the
   handoff/device lists had no clear grouped-list hierarchy.

## 2. The design system (single source of truth)

All tokens now live in [`apps/mobile/src/theme.ts`](../apps/mobile/src/theme.ts)
(extending shared monochrome colors from `@aura/ui-tokens`):

- **Color (monochrome ink)** — `canvas #080808`, `surface #101010`,
  `surfaceRaised #161616`, `surfaceHover #1e1e1e`, `surfacePressed #232323`,
  `surfaceSunken #0b0b0b`; text `#f5f5f3` / `#a3a3a0` / `#767672`; hairline
  `borderSubtle rgba(245,245,243,0.10)`, `borderAccent rgba(245,245,243,0.32)`;
  white accent / black on-accent; overlays as `scrim`/`modalScrim`. Status tones
  (`local`, `warning`, `info`, `danger`) remain grayscale and always pair with an
  icon and/or text label — color is never the only signal.
- **Typography ramp** — `textStyles`: `display 34/39`, `title 28/34`,
  `heading 21/27`, `subheading 17/23`, `headline 15/21`, `body 15/23`,
  `bodyStrong`, `callout 14/20`, `calloutStrong`, `subhead 13/19`,
  `subheadStrong`, `footnote 12/17`, `caption 11/14` (tracked uppercase),
  `badge 10/13`, `button 15/20`, `buttonSmall 13/17`, `tabLabel 11/14`,
  `mono 12/17`. Screens never write `fontSize` literals.
- **Spacing** — 4-point scale `xxs 2, xs 4, sm 8, md 12, lg 16, xl 20, xxl 24,
  xxxl 32, huge 40, giant 48`. Layout rhythm: screen gutter 16, group gap 24,
  row gap 8–12.
- **Radius** — `xs 6, sm 8, md 12, lg 18, xl 22, full 999` (no raw radii).
- **Layout** — `screen 16`, `rowMinHeight 52`, `controlMinHeight 46`,
  `smallControlMinHeight 40` + 4–10pt hit slop, `hitSlop 4`.
- **Elevation** — only two `boxShadow` strings: `floating` (toasts) and `sheet`
  (bottom sheets). No legacy `shadow*`/`elevation` props, no shadows on cards.
- **Motion** — `quick 110ms`, `base 200ms`, `gentle 280ms` (see §5).

### Component library (`src/components/ui.tsx`, `icon.tsx`, `bottom-tabs.tsx`)

| Primitive | Purpose / contract |
| --- | --- |
| `AppText` | Every text node. Variant from the type ramp + semantic tone; supports `selectable`, headers, dynamic type scaling (never disabled app-wide). |
| `AppButton` | Variants `primary` (white fill), `secondary`, `ghost`, `danger` (outlined), `dangerGhost`; sizes `md` 48, `sm` 40 + hitSlop; optional Ionicons icon; pressed scale/background; disabled uses an explicit muted surface (not washed-out opacity); loading keeps the label and exposes `busy`. |
| `IconButton` | 44pt (or 36 + hitSlop) icon-only control with required `accessibilityLabel`, ghost/surface/danger variants. |
| `ScreenHeader` | 28pt screen title + optional subtitle + trailing action (used by Chats/Devices/Settings). |
| `SectionHeader` | 11pt tracked uppercase section label + optional note/trailing action. |
| `Group` | One native-style grouped surface per section (surface, hairline border, 18 radius) — replaces per-item cards. |
| `Row` | 52pt-min list row with pressed highlight (no squish scale on full-width rows), optional `onPress`, role/state props. |
| `Separator` | Hairline divider with inset aligned to row text. |
| `Badge` | Small monochrome pill for model/OTA/revoked states only (reduced from badge-on-everything). |
| `Banner` | Inline status block with tone icon (`information-circle`, `checkmark-circle`, `warning`, `alert-circle`), title/message, optional action. |
| `Field` | Label + 48pt input with focus border/selection tokens + hint. |
| `PresetBar` | 3-way segmented control with icons (eye/document/monitor), 44pt targets, `tablist`/`tab` semantics, tagline caption. |
| `BottomSheet` / `ConfirmSheet` | One Modal primitive for all sheets: dimmed backdrop, top handle, header with title/subtitle + 44pt close, scrollable body, footer, bottom safe-area inset, Android back via `onRequestClose`, blocked dismiss while busy. ConfirmSheet wraps it with Cancel/Confirm and inline error alert. |
| `ProgressBar` | Determinate width or animated indeterminate bar (`translateX`, `useNativeDriver`), progressbar accessibility values, respects reduced motion. |
| `ToastStack` | Safe-area top stack, tone icon, whole toast is a 52pt+ dismiss target with close glyph, enters with 200ms ease-out opacity+translateY and exits in 110ms (`Animated`, native driver, reduced-motion aware). |
| `Icon` | Single icon family: Ionicons (`@expo/vector-icons@15`, already-compatible Expo font pipeline). |
| `BottomTabs` | Icon + label tab bar with top hairline, safe-area bottom padding, filled active icon, numeric handoff badge, `tablist`/`tab` + selected state; no pill container, no sliding animation. |

Dependencies added (minimal and justified):
`@expo/vector-icons` (one platform-consistent icon family, ~390 KB font asset)
and `react-native-safe-area-context` (correct notch/gesture insets; the core RN
`SafeAreaView` is deprecated and ineffective on Android edge-to-edge).
Rejected as unnecessary for this pass: Reanimated + Worklets, `@expo/ui`
(native SwiftUI/Compose rework would add native surface for little gain over the
fixed sheet/tabs primitives and risk the QVAC build), `expo-haptics`,
`expo-router` restructure. Because a native module was added, the app version was
bumped to **0.2.0 / versionCode 2** so the new binary gets its own
`runtimeVersion 0.2.0`.

**OTA compatibility (commit `5d639cf`):** all safe-area reads now go through
`src/components/safe-area.tsx`, which lazily loads
`react-native-safe-area-context` only when the installed binary exposes
`RNCSafeAreaContext`; on the older 0.1.0 preview binary it falls back to a JS
implementation (Android status-bar height for top, 16 dp bottom). Ionicons came
from the `ExpoFontLoader`/`ExpoAsset` native modules already embedded in the
Expo SDK 58 0.1.0 APK, so the redesigned bundle is now published over the air to
**both runtime `0.1.0` and runtime `0.2.0`** (see §7). Screenshots below show
the 0.2.0 native-safe-area rendering path; future JS/UI changes use the same
`npm run eas:update:preview -w @aura/mobile` dual-runtime publisher.

## 3. Screen-by-screen changes

### App shell, boot, tabs (`App.tsx`, `bottom-tabs.tsx`)
- Root now uses `SafeAreaProvider` + `useSafeAreaInsets`; removed deprecated core
  `SafeAreaView` and the Android-only status-bar padding hack.
- Boot uses the shared aperture mark, a real indeterminate `ProgressBar` (no
  fake 42% bar), and an icon-led error block with Retry.
- Tab bar: `Chats` / `Devices` / `Settings` with Ionicons outline/filled states,
  11pt labels, 48pt targets, 24pt bottom safe area, handoff badge.

### Welcome (`WelcomeScreen.tsx`)
- Task-first hero: "What do you want to look at?" + concise value line; brand
  row with aperture mark and ON-DEVICE pill.
- Model panel is one grouped surface with status badge, real progress bar,
  ready/error states and a `Prepare model` icon button; the cache/OTA/licence
  explanation is one short footnote.
- Modes are a single grouped list with 42pt icon tiles, name/tagline/description
  and chevron; removed the oversized marketing copy and separate sync card.
  Privacy/agency footnotes remain at the bottom.

### Chats (`ChatsScreen.tsx`)
- `ScreenHeader` with title and trailing primary `+ New` action.
- Sync status is context-appropriate: compact banners only for local-only /
  signed-out / sync-off with one action; a single subtle "Synced as … · images
  stay local" line when healthy.
- Handoffs are a grouped list (mail icon, title, time/shared image meta, chevron,
  loading spinner) with "View all" instead of nested cards and two buttons.
- Conversations are a grouped list with preset icon tiles, title, concise meta
  (`Understand · 2 messages · 3 min ago`) and an activity indicator while
  analysing.
- Empty state is an intentional centered block (icon tile, heading, copy) with a
  grouped "Choose a mode" list instead of a card inside a card.
- Sync error banner offers Retry.

### Conversation (`ConversationScreen.tsx`, `MessageBubble.tsx`)
- Compact header: back, truncated title + `n messages · text synced / on this
  phone`, then icon buttons for sync (spinner while syncing), send-to-device
  (surface button) and delete; removed duplicate preset badges and the wrapping
  button row.
- `PresetBar` (with icons) sits at the top of every conversation, including empty
  states; disabled while analysing.
- Empty state: mode icon tile, tagline, description, grouped example-question
  rows (tap to fill the draft), privacy note.
- Messages: assistant replies are unboxed editorial rows (aperture avatar, AURA,
  subtle EDITED badge, time, body, model·duration·local meta, icon actions);
  user messages are right-aligned raised bubbles with thumbnail/meta and quiet
  actions. Attachments live in one bordered card with image, file info, Share or
  Download action, and a proper offline placeholder; images are labelled.
- Editing preserves the draft, shows the "original kept" note, Cancel/Save;
  original-output toggle reveals a quoted block instead of a dashed box.
- Streaming uses the same assistant header rhythm with spinner, live text and a
  composer **stop** button (single cancel path, accessible label). Errors and
  cancellations show an alert banner with Retry/Dismiss.
- Composer redesigned as a chat composer: pending thumbnails with 44pt remove
  targets, 70pt multiline input with round send/stop button, then a compact tool
  row (photo library / camera icon buttons, contextual privacy/follow-up hint,
  `n/4` counter). Keyboard avoidance uses iOS padding and Android's native
  resize; interactive dismiss on iOS, on-drag on Android.
- All sheets (Handoff, Delete, Upload image consent) use the shared BottomSheet.

### Devices (`DevicesScreen.tsx`, `AuthForm.tsx`, `PairScanner.tsx`)
- Local-only state: icon-led intro + one grouped Supabase connection form
  (focused inputs, inline error, Save button) + footnote.
- Configured state is split into grouped sections: Sync project (host + build
  env/saved badge + Change project), Account (signed-in email + sign out; this
  phone ID/status), Pair a desktop (single tappable QR row), Paired devices
  (grouped rows with platform icon, last seen/app version, Revoked badge or
  Revoke), and Handoffs (Pull button, grouped handoff rows with mail status icon,
  source/time/shared-image meta, tap to open + sibling revoke icon button with no
  nested Pressables).
- AuthForm: Pressable segmented control (44pt), focused fields, icon-led error
  and email-confirmation notice, primary Sign in/Create account with loading.
- PairScanner: shared BottomSheet; corner-bracket scanner reticle; camera
  permission state with icon and Allow action; inline scan error with retry;
  pairing confirmation shows code expiry/device in grouped rows; success state
  with check mark and Done.
- HandoffSheet: shared BottomSheet with handle/footer; gate states are centered
  icon/title/text/action blocks (no nested cards); device radio rows and image
  checkbox rows are 52pt grouped rows; consent box updates live between
  "Only text will be synced" and "N image(s) will upload…"; Upload & send /
  Send handoff primary action.

### Settings (`SettingsScreen.tsx`)
- Six stacked cards reduced to four native-style sections plus a quiet about
  block: Local model (status, progress, Prepare, compact model details rows,
  cache/update footnote), Sync & privacy (native Switch with monochrome colors,
  sync identity/action row, local images summary), Storage (borderless 4-cell
  metrics strip with dividers, last analysis row, Clear local data ghost action
  with inline confirmation sheet and save-error banner), App updates (channel +
  runtime + OTA badge, concise copy, Check for updates / Reload to apply, errors)
  and About (version 0.2.0, agency statement, licences).
- Switch uses white active track with dark thumb for a clear monochrome on state.

### Toasts & sheets
- Toasts sit below the safe-area top, use icons per kind, real `boxShadow`, and
  animated enter/dismiss; all other screens/sheets use shared motion language.

## 4. States coverage

| Screen / flow | Loading | Empty | Error | Success |
| --- | --- | --- | --- | --- |
| App boot | Indeterminate bar | — | Icon + message + Try again | — |
| Welcome / model | Badge LOADING + progress + status | Not loaded → Prepare action | ERROR badge + error text | READY badge + check state |
| Chats | Sync button spinner, handoff spinner | Empty conversations with mode list | Sync banner with Retry | Synced status line / local-only banner variants |
| Conversation | Streaming assistant block + stop button | Mode icon, examples, privacy note | Alert banner + Retry/Dismiss (cancel variant) | Final assistant message width meta + actions |
| Devices | Auth session row spinner, loading buttons | No other devices / no handoffs rows | Inline form/config, registration, handoff, pairing errors | Signed-in row, pairing confirmed, synced project badge |
| Settings | Model progress + status, OTA busy buttons | Zero-image/zero-data copy | Model error banner, save warning, OTA error | READY/loaded state, OTA up-to-date/downloaded, cleared data toast |
| Handoff / upload | Button loading states | No images → text-only copy | Inline alert with retryable message | Consent updates + toast, sheet closes |
| Pairing | Camera permission check / busy pairing | — | Scan error + Try again; submit error inline | "Pairing confirmed" success state |
| Auth | Busy button + spinner | — | Inline error alert; email confirmation notice | Returns to signed-in state |

## 5. Motion and interaction feedback

Gate applied per `expo-animation`:
- **Tabs and routine navigation (100+/day):** no animation; instant selected
  state (no pill sliding).
- **Press feedback (many/day):** `Pressable` pressed state on press-in — buttons
  scale to 0.985 with pressed background; rows use a background highlight (no
  squish on full-width rows); 40–44pt controls carry hit slop; no `Touchable*`.
- **Toasts (occasional):** enter `Animated.parallel` opacity + translateY(-8→0)
  over `motion.base` 200ms with strong ease-out; tap dismisses with 110ms
  opacity/translateY out before removal; native driver. Reduced motion skips
  translation.
- **Indeterminate progress (state indication):** `Animated.loop` translating a
  38%-wide bar over 1250ms linear (native driver); determinate bars use width.
  Reduced motion stops the loop at a static bar.
- **Sheets/modals (occasional):** platform `Modal animationType="slide"` for
  bottom sheets with dimmed backdrop; Android hardware back wired through
  `onRequestClose`; no entrance animation on lists or screens.

## 6. Accessibility and native conventions

- Safe areas: top insets on all root screens/headers; bottom insets on tab bar,
  composer and sheets; modal statusBarTranslucent on Android.
- Touch targets: `IconButton` 44×44 (or 36 + 4pt hitSlop = 44), `AppButton` md 48,
  sm 40 + 4pt hitSlop = 48, rows ≥ 52, composer tools 40 + hitSlop, pending
  remove 24 + 10pt hitSlop = 44.
- Roles/states: buttons (`disabled`/`busy`), tabs (`tablist`/`tab`/`selected`),
  radio rows, checkbox rows, progressbar values, `alert` for errors/toasts,
  headings, modal `accessibilityViewIsModal` with title header, labels on every
  icon-only button and image.
- Text: selectable for answers, errors, notices, metadata values; Dynamic Type
  remains enabled; `fontVariant: ['tabular-nums']` on counters; `numberOfLines`
  only where truncation is intentional (titles/meta) with full text still in
  the flow for actions.
- Inputs: 48pt, focus border, correct keyboard/autoComplete/returnKeyType, iOS
  keyboard inset adjustment on Devices, KeyboardAvoidingView on Conversation,
  `keyboardShouldPersistTaps="handled"`.
- Platform conventions: native `Switch`, Android hardware back handled at App
  and Modal levels, no emoji or letter glyphs, one Ionicons family, no gradients,
  no fake terminal styling. Custom navigation is retained from the existing app
  (not migrated to Expo Router) to preserve working logic; its chrome follows
  platform conventions (icon+label tabs, safe-area, back handling).
- Deliberate platform-neutral monochrome treatment documented in theme tokens;
  icons/labels always accompany status so grayscale never removes meaning.

## 7. Verification

- **Design-system drift before → after** (same grep rules; mobile source lines):

  | Metric | Before | After |
  | --- | --- | --- |
  | Raw `fontSize:` literals | 143 (2.39 / 100 SLOC) | **0** |
  | Raw spacing literals | 198 (3.31 / 100 SLOC) | **22** (0.30 / 100 SLOC; remaining are 1px optical nudges, a 3px segmented-control inset and geometry sizes) |
  | Raw `borderRadius:` literals | 55 | **0** |
  | Legacy shadow props | 5 | **0** |
  | Hardcoded hex outside theme | 3 | **0** |
  | Raw `<Text>` outside primitive | 188 | **1** (`AppText` itself) |
  | `<Modal>` implementations | 3 | **1** (`BottomSheet`) |
  | `Touchable*` / emoji / gradients | 0 | 0 |

- `npm run typecheck -w @aura/mobile` — pass.
- `npm run lint` (repo) — pass.
- `npm run test` — **13 files, 106 tests** pass, including 9 mobile
  design-system invariants in `tests/mobile-design-system.test.ts` (single
  token entry, zero hardcoded colors/font sizes, centralized modal, no legacy
  touchables/shadows/gradients/raw Text, Ionicons instead of glyphs, safe-area
  optional adapter + accessible tab bar, shared button/sheet/toast contracts),
  3 OTA config/publisher tests in `tests/mobile-ota.test.ts`, and 4
  everyday-chat/speed-budget tests in `tests/mobile-ux.test.ts`, plus the
  desktop control-centre/screen-diff suites (`tests/desktop-control-centre.test.tsx`,
  `tests/screen-diff.test.ts`, expanded `tests/desktop-app.test.tsx`).
- `npm run verify` — pass (lint + all workspace typechecks + 106 tests + desktop
  build + mobile typecheck).
- `npx expo export --platform android` — pass: Android Hermes bundle (~19 MB)
  + Ionicons.ttf asset (390 KB), includes `expo-updates`.
- `npx expo prebuild --platform android --no-install` — pass: QVAC tree-shaken
  worker (39 android-arm64 native files), safe-area-context included.
- **Rendered screen checks** (Playwright against the RN Web harness, 390×844):
  - Initial redesign: 23 screens rendered with no application errors; 20-screen
    audit found no horizontal overflow, no unnamed controls, minimum 36×36
    visual controls with hitSlop = 44pt target (standard buttons 40/44/48pt;
    rows ≥ 52pt). Interaction checks passed for original-output toggle,
    edit/save/cancel, handoff image consent toggles, pairing success, OTA
    up-to-date, and loading progressbar.
  - Simplified follow-up: 10 new screenshots in `docs/ui-audit/simplified/`
    rendered with no application errors. Interaction checks passed for Chat
    options → Delete confirmation, photo-ready send enabled with empty text, and
    Settings OTA up-to-date response.
- **EAS preview APK (`0.2.0`, versionCode 2) — FINISHED**
  (`b2790e80-27b4-44f8-9bfd-e055262d4206`, 2026-12-20T08:37:54Z, commit
  `261ee67`): 208 MB / 634 entries, APK contains
  `lib/arm64-v8a/libreact_codegen_safeareacontext.so` and the safe-area
  provider/native module plus `Ionicons.ttf`. Local file:
  `artifacts/aura-preview-0.2.0.apk` (gitignored), SHA-256
  `c3de45c53d5ce6742be462749848e522e19b1d87e43bec3d474834f703f5cf8e`.
  This verifies the new native module additions compile into the Android app.
- **Dual-runtime OTA update published from commit `5d639cf`**:
  - runtime `0.1.0` (existing preview APK): Android update
    `01a292d9-426e-7ecb-aa3b-add99a6d9788`, group
    `ba830890-4eef-46cc-8b50-ba3d0b28a910`, manifest
    <https://u.expo.dev/update/01a292d9-426e-7ecb-aa3b-add99a6d9788>.
  - runtime `0.2.0` (new preview APK): Android update
    `01a292db-5b49-7843-9eed-7638d026c6fe`, group
    `4372acdc-d2fd-494b-9929-3ca812a9cef4`, manifest
    <https://u.expo.dev/update/01a292db-5b49-7843-9eed-7638d026c6fe>.
  - Both runtimes returned HTTP 200 from the Expo Updates manifest endpoint
    with the matching `expo-update-id` for channel `preview`. The earlier
    0.2.0-only update `01a2929c-d2a0-7b5b-8711-e4e50ef38090` (commit `261ee67`)
    is superseded.
- **Current simplified UI + speed update published from commit `caa3723`**:
  - runtime `0.1.0`: Android update `01a29328-86aa-7584-bc59-3aa2b1ccd933`,
    group `7a2069e3-2b08-4f93-8467-6d7594ec889c`, manifest
    <https://u.expo.dev/update/01a29328-86aa-7584-bc59-3aa2b1ccd933>.
  - runtime `0.2.0`: Android update `01a2932a-909c-71b8-a212-8d7041488ea5`,
    group `38461f7d-090d-4beb-a1e5-e10783ec2a3e`, manifest
    <https://u.expo.dev/update/01a2932a-909c-71b8-a212-8d7041488ea5>.
  - Expo Updates manifest lookup returned HTTP 200 with matching
    `expo-update-id` for both runtimes. On-device download/reload is still
    pending a physical phone.

### Screenshots included (`docs/ui-audit/screens/`)

`welcome`, `welcome-bottom`, `welcome-loading`, `chats`, `chats-empty`,
`chats-local`, `conversation`, `conversation-read`, `conversation-empty`,
`conversation-streaming`, `conversation-error`, `devices-local`,
`devices-signed-out`, `devices-signed-in`, `devices-signed-in-bottom`,
`settings`, `settings-bottom`, `settings-loading`, `sheet-handoff`,
`sheet-pair`, `sheet-pair-confirm`, `auth`, `toasts`.

## 7.1 Follow-up: everyday-user chat simplification and faster answers (commit `caa3723`)

User feedback after the first redesign: the chat UI was too technical and
text-heavy for non-technical users, and answers took too long even when the
model was already loaded. Root causes found and fixed:

**UI simplification**

- **Welcome**: removed the model-status panel, mode descriptions, marketing
  eyebrow and privacy paragraphs. One heading, one short sentence, one
  `Get started` button and one privacy footnote.
- **Chats**: removed local-only/sync banners and the mode list. The empty state
  is one friendly heading with `Start a chat`; the list shows only title + time.
  Sync/handoff controls stay available in Devices and the chat menu.
- **Conversation**: header is now just Back, title and a `⋯` Chat options sheet
  (Sync chat, Send to another device, Delete chat). Removed the persistent
  Understand/Read/Work bar, per-message timestamps, model/duration metadata and
  technical subtitles. Empty chat is photo-first (`Choose photo` / `Take photo`
  buttons + plain `Photo / Document / Screen` chips). A photo can be sent
  without typing — the hook supplies a plain default question. Composer is a
  single-line-height input with two small attach icons and the send/stop button.
- **Messages**: user bubbles contain only photo/question; assistant answers are
  plain text with three compact icon actions (copy, share, edit) and optional
  `Show original`. Attachments show the photo with a compact share/download
  icon; filenames/sizes/bytes metadata were removed from the chat surface.
- **Settings**: compact `On-device AI`, `Devices & sync`, `Storage`,
  `App updates` and About sections with short sentences; removed runtime,
  quantization, channel/update ID, last-run diagnostics and duplicated
  explanations. Technical detail remains in docs/logs.
- **Devices**: shortened headings, setup copy, pairing instructions and
  handoff notes. Features and explicit consent flows are unchanged.

**Model speed (root causes fixed in mobile config/hook)**

- **Generation budget**: `predict` dropped from 640 to 160 tokens, and the
  mobile question includes a concise instruction: 2–3 short sentences, simple
  words, under 60 words unless the user asks for detail. Evaluation showed
  ~98–119 generated tokens taking ~215–250 s on a 6-vCPU CPU host; the old
  640-token ceiling could waste minutes if the model rambled.
- **Vision + context budget**: `imageMaxTokens` 1024 → 512 (the value used in
  the real evaluation run; prompt processing scales with visual tokens),
  `ctxSize` 8192 → 4096.
- **Follow-up text waste**: history sent to the model was up to 10 messages /
  5000 characters and QVAC re-prefilled it on every request (`cacheTokens: 0`
  in evaluation stats). Now only the last 2 messages / 1200 characters are sent
  on a follow-up, and **no history at all when a new photo is attached**.
- **Honest waiting UI**: replaced the stale "first analysis loads the model…"
  paragraph (shown even when the model was already loaded) with one line
  (`Looking at your photo…` or `Getting ready…`), a live elapsed timer, a
  progress bar only while the model is loading, and the stop button.
- **Model reuse**: the provider singleton already stayed loaded between
  questions (`VisionService` reuses `provider.isReady()`); tests continue to
  assert initialization happens once across analyses.

Latest rendered checks (`docs/ui-audit/simplified/`, RN Web harness at
390×844 @2x): Welcome, Chats empty/list, Chat empty/photo-ready/answer/streaming,
Settings, Settings loading and delete sheet all render with no application
errors; interaction checks passed for Chat options → Delete confirmation, send
enabled with a photo and empty text, and Settings OTA up-to-date state.

## 8. Remaining limitations / next checks on hardware

- Native-device visual QA (Android + iOS) and keyboard/sheet/haptic feel need a
  physical-device pass; the Expo Simulators service is unavailable on the
  current free EAS plan. Install the 0.2.0 preview APK (or let an existing
  0.1.0 preview install fetch the published OTA bundle) on an Android phone and
  check dynamic type 200%, TalkBack traversal, dark-mode system nav bar, gesture
  nav inset (native safe-area path on 0.2.0; JS fallback insets on 0.1.0),
  keyboard open/close while typing in the composer and Devices form, and
  reduced-motion behavior.
- Icon font loading on first frame uses `@expo/vector-icons`/`expo-font`'s
  built-in asset loading; verify there is no first-frame blank glyph flash on a
  cold native launch (preload with `useFonts` if observed).
- Custom state navigation (chats/devices/settings + conversation) was retained
  rather than migrating to Expo Router; if the app grows, adopt
  `expo-router`/native tabs/sheets for platform-native transitions and deep
  links.
- Mobile remains dark-monochrome only by brand choice; light mode is available
  on the desktop client only.
- Long conversation histories still render in a `ScrollView`; consider
  `FlatList`/`FlashList` with inverted layout if histories routinely exceed
  hundreds of messages.
