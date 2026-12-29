export type PageId = 'home' | 'mobile' | 'desktop' | 'privacy' | 'download'
export type Viewport = 'desktop' | 'mobile'
export type StudioMode = 'edit' | 'preview'
export type MediaKey =
  | 'desktop'
  | 'mobile'
  | 'mobileResult'
  | 'mobileHistory'
  | 'mobileOverlay'
  | 'notes'
  | 'none'
export type BoxVariant = 'cards' | 'steps' | 'platforms' | 'list'
export type SectionKind = 'hero' | 'split' | 'boxes' | 'cta'

export interface BoxItem {
  id: string
  kicker?: string
  title: string
  body: string
  actionLabel?: string
  actionHref?: string
}

export interface PointItem {
  id: string
  text: string
}

export interface HeroData {
  eyebrow: string
  line1: string
  line2: string
  accent: string
  body: string
  primaryLabel: string
  primaryHref: string
  secondaryLabel: string
  secondaryHref: string
  note: string
  media: MediaKey
}

export interface SplitData {
  eyebrow: string
  title: string
  body: string
  points: PointItem[]
  media: MediaKey
  flip: boolean
}

export interface BoxesData {
  eyebrow: string
  title: string
  intro: string
  variant: BoxVariant
  boxes: BoxItem[]
}

export interface CtaData {
  eyebrow: string
  title: string
  body: string
  primaryLabel: string
  primaryHref: string
  secondaryLabel: string
  secondaryHref: string
  note: string
}

export type Section =
  | { id: string; kind: 'hero'; visible: boolean; data: HeroData }
  | { id: string; kind: 'split'; visible: boolean; data: SplitData }
  | { id: string; kind: 'boxes'; visible: boolean; data: BoxesData }
  | { id: string; kind: 'cta'; visible: boolean; data: CtaData }

export interface PageDef {
  id: PageId
  label: string
  navLabel: string
  sections: Section[]
}

export interface SiteChrome {
  brand: string
  tagline: string
  navCtaLabel: string
  navCtaHref: string
  footerBlurb: string
  footerFine: string
}

export interface SiteState {
  version: 1
  chrome: SiteChrome
  pages: PageDef[]
}

export const GITHUB_URL = 'https://github.com/bolajiev/localpilot-vision'
export const WIN_URL =
  'https://github.com/bolajiev/localpilot-vision/releases/download/desktop-v0.1.1/LocalPilot-Vision-0.1.1-Setup.exe'
export const LINUX_URL =
  'https://github.com/bolajiev/localpilot-vision/releases/download/desktop-v0.1.1/LocalPilot-Vision-0.1.1-linux-x86_64.AppImage'
export const UPDATES_DOC =
  'https://github.com/bolajiev/localpilot-vision/blob/master/docs/UPDATES.md'

export const STORAGE_KEY = 'lp-web-studio-v1'

let seq = 0
export function newId(prefix: string): string {
  seq += 1
  return `${prefix}-${Date.now().toString(36)}-${seq}`
}

export const INITIAL_SITE: SiteState = {
  version: 1,
  chrome: {
    brand: 'LocalPilot Vision',
    tagline: 'See it. Know it. Keep it local.',
    navCtaLabel: 'Get the app',
    navCtaHref: 'page:download',
    footerBlurb:
      'A private optical instrument for your screen and surroundings. Real local vision with VisionPsy2-850M, on your phone and computer.',
    footerFine:
      'Android preview OTA is live for runtimes 0.1.0–0.4.0. Desktop Daylights ships next. No cloud vision call.'
  },
  pages: [
    {
      id: 'home',
      label: 'Home',
      navLabel: 'Home',
      sections: [
        {
          id: 'home-hero',
          kind: 'hero',
          visible: true,
          data: {
            eyebrow: 'Daylights Optics · Android + desktop',
            line1: 'See it.',
            line2: 'Know it.',
            accent: 'Keep it local.',
            body: 'A private optical assistant for your phone and computer. Point at anything, scan your screen, and keep every frame on your own device.',
            primaryLabel: 'Get Android preview',
            primaryHref: 'page:download',
            secondaryLabel: 'View the source',
            secondaryHref: GITHUB_URL,
            note: 'VisionPsy2-850M runs locally. No cloud vision call.',
            media: 'desktop'
          }
        },
        {
          id: 'home-what',
          kind: 'boxes',
          visible: true,
          data: {
            eyebrow: 'What it does',
            title: 'A clear answer, with the evidence kept close.',
            intro: 'Three simple moves. No account needed to start, no magic, no hidden cloud step.',
            variant: 'cards',
            boxes: [
              {
                id: 'home-what-1',
                kicker: 'Capture',
                title: 'Point at anything',
                body: 'Take a photo, choose one from your library, or tap the floating screen orb over any app.'
              },
              {
                id: 'home-what-2',
                kicker: 'Understand',
                title: 'Read it on-device',
                body: 'VisionPsy2-850M explains the frame locally, then keeps the original model output beside your edits.'
              },
              {
                id: 'home-what-3',
                kicker: 'Keep',
                title: 'Keep the frame',
                body: 'Answers become observation sheets. History is a contact sheet of every capture, stored on your device.'
              }
            ]
          }
        },
        {
          id: 'home-notes',
          kind: 'split',
          visible: true,
          data: {
            eyebrow: 'Field notes',
            title: 'The frame stays pinned as proof.',
            body: 'A compact, multi-turn answer over any app. Follow up without losing sight of what the model actually read.',
            points: [
              { id: 'home-notes-p1', text: 'Captured screen pinned beside every answer' },
              { id: 'home-notes-p2', text: 'Follow-up questions reuse the same frame' },
              { id: 'home-notes-p3', text: 'Copy, edit or save a note; the original stays' }
            ],
            media: 'notes',
            flip: false
          }
        },
        {
          id: 'home-steps',
          kind: 'boxes',
          visible: true,
          data: {
            eyebrow: 'How it works',
            title: 'Three moves, nothing hidden.',
            intro: '',
            variant: 'steps',
            boxes: [
              {
                id: 'home-steps-1',
                title: 'Frame it',
                body: 'Shoot, pick a file or scan your screen. One moment is captured; nothing runs in the background.'
              },
              {
                id: 'home-steps-2',
                title: 'Read it',
                body: 'The local model streams a plain answer while the aperture turns in the viewfinder.'
              },
              {
                id: 'home-steps-3',
                title: 'Keep it',
                body: 'The frame and answer stay together in History. You choose what moves between devices.'
              }
            ]
          }
        },
        {
          id: 'home-cta',
          kind: 'cta',
          visible: true,
          data: {
            eyebrow: 'Try it now',
            title: 'Android preview is live.',
            body: 'The Daylights OTA is ready for the installed preview app. Desktop Daylights follows after phone feedback.',
            primaryLabel: 'Open download notes',
            primaryHref: 'page:download',
            secondaryLabel: 'GitHub source',
            secondaryHref: GITHUB_URL,
            note: 'preview OTA · runtimes 0.1.0–0.4.0 · JS-only'
          }
        }
      ]
    },
    {
      id: 'mobile',
      label: 'Mobile',
      navLabel: 'Mobile',
      sections: [
        {
          id: 'mobile-hero',
          kind: 'hero',
          visible: true,
          data: {
            eyebrow: 'Android · Daylights Optics',
            line1: 'A viewfinder',
            line2: 'in your',
            accent: 'pocket.',
            body: 'Point, tap the orange shutter, and read a clear answer on your phone. The frame stays beside it, marked Kept local.',
            primaryLabel: 'Read download notes',
            primaryHref: 'page:download',
            secondaryLabel: 'GitHub source',
            secondaryHref: GITHUB_URL,
            note: 'Observation sheets · contact-sheet History · floating screen orb',
            media: 'mobile'
          }
        },
        {
          id: 'mobile-split',
          kind: 'split',
          visible: true,
          data: {
            eyebrow: 'Viewfinder home',
            title: 'A shutter, not a chatbot.',
            body: 'The home screen opens as a daylight viewfinder. The orange bar is the only loud thing; the rest is paper, optics and real status.',
            points: [
              { id: 'mobile-split-p1', text: 'Ink viewfinder with orange reticle and sun' },
              { id: 'mobile-split-p2', text: 'Tactile Take photo shutter + library picker' },
              { id: 'mobile-split-p3', text: 'Real local status: Ready locally or On demand' }
            ],
            media: 'mobileResult',
            flip: true
          }
        },
        {
          id: 'mobile-boxes',
          kind: 'boxes',
          visible: true,
          data: {
            eyebrow: 'Made for the phone',
            title: 'Small surface. Complete loop.',
            intro: '',
            variant: 'cards',
            boxes: [
              {
                id: 'mobile-boxes-1',
                kicker: 'Observe',
                title: 'Observation sheets',
                body: 'Your evidence photo is pinned at the top of every result, with the question and answer set like field notes.'
              },
              {
                id: 'mobile-boxes-2',
                kicker: 'Retain',
                title: 'Contact-sheet History',
                body: 'Every observation becomes a frame with a timestamp and real answer status, kept on this phone.'
              },
              {
                id: 'mobile-boxes-3',
                kicker: 'Overlay',
                title: 'Screen orb',
                body: 'A floating Daylights lens scans one tap over other apps and shows the paper result sheet right there.'
              }
            ]
          }
        },
        {
          id: 'mobile-orb',
          kind: 'boxes',
          visible: true,
          data: {
            eyebrow: 'Screen orb',
            title: 'One tap, over any app.',
            intro: '',
            variant: 'steps',
            boxes: [
              {
                id: 'mobile-orb-1',
                title: 'Turn it on',
                body: 'Allow display over other apps and screen capture once in Settings → Screen orb.'
              },
              {
                id: 'mobile-orb-2',
                title: 'Tap the lens',
                body: 'Drag the floating lens anywhere. One tap captures only the moment you chose.'
              },
              {
                id: 'mobile-orb-3',
                title: 'Read and keep',
                body: 'Copy, open in LocalPilot or drag the sheet down. Every scan lands in History.'
              }
            ]
          }
        },
        {
          id: 'mobile-cta',
          kind: 'cta',
          visible: true,
          data: {
            eyebrow: 'OTA live',
            title: 'Try Daylights on your phone.',
            body: 'Open the installed 0.4.0 preview app → Settings → App updates → Check for updates. The new UI loads over the air.',
            primaryLabel: 'Open download notes',
            primaryHref: 'page:download',
            secondaryLabel: 'GitHub source',
            secondaryHref: GITHUB_URL,
            note: 'JS OTA · new icon + native overlay colours need a future APK'
          }
        }
      ]
    },
    {
      id: 'desktop',
      label: 'Desktop',
      navLabel: 'Desktop',
      sections: [
        {
          id: 'desktop-hero',
          kind: 'hero',
          visible: true,
          data: {
            eyebrow: 'Windows + Linux · Daylights Optics',
            line1: 'A daylight',
            line2: 'instrument on',
            accent: 'your desktop.',
            body: 'One floating lens over any app, and a paper workspace for reading, following up and keeping the frame. The Daylights desktop build ships next.',
            primaryLabel: 'View the source',
            primaryHref: GITHUB_URL,
            secondaryLabel: 'Android preview',
            secondaryHref: 'page:download',
            note: 'Public desktop 0.1.1 remains the previous UI until the next release.',
            media: 'desktop'
          }
        },
        {
          id: 'desktop-split',
          kind: 'split',
          visible: true,
          data: {
            eyebrow: 'Assistant home',
            title: 'One stage. One click. Over any app.',
            body: 'The home screen is built around a single ink instrument stage with an animated aperture and an orange Quick scan bar. Everything else is paper, rules and real status.',
            points: [
              { id: 'desktop-split-p1', text: 'Quick scan with Ctrl + Shift + Space' },
              { id: 'desktop-split-p2', text: 'Field notes open without stealing focus' },
              { id: 'desktop-split-p3', text: 'Light is the default; Night Optics lives in Settings' }
            ],
            media: 'notes',
            flip: true
          }
        },
        {
          id: 'desktop-boxes',
          kind: 'boxes',
          visible: true,
          data: {
            eyebrow: 'Workspace',
            title: 'Evidence, answer, archive.',
            intro: '',
            variant: 'cards',
            boxes: [
              {
                id: 'desktop-boxes-1',
                kicker: 'Observe',
                title: 'Observation sheet',
                body: 'The captured frame sits above the question and answer. Edit the answer without losing the model’s original.'
              },
              {
                id: 'desktop-boxes-2',
                kicker: 'Pin proof',
                title: 'Field notes',
                body: 'A compact card over your current app, with the captured screen pinned as proof and a follow-up composer always ready.'
              },
              {
                id: 'desktop-boxes-3',
                kicker: 'Archive',
                title: 'Contact sheet',
                body: 'History collects every session as a frame. Activity records real local runs, never invented steps.'
              }
            ]
          }
        },
        {
          id: 'desktop-local',
          kind: 'boxes',
          visible: true,
          data: {
            eyebrow: 'Local model',
            title: 'A real instrument, not a badge.',
            intro: '',
            variant: 'steps',
            boxes: [
              {
                id: 'desktop-local-1',
                title: 'Runs here',
                body: 'VisionPsy2-850M runs locally through QVAC on CPU, with the runtime and latency recorded on every answer.'
              },
              {
                id: 'desktop-local-2',
                title: 'Stays yours',
                body: 'Frames, answers and notes live under your local app data until you delete a session or clear local data.'
              },
              {
                id: 'desktop-local-3',
                title: 'Moves only when you ask',
                body: 'Handoff sends text by default. Images upload only when you tick them and confirm.'
              }
            ]
          }
        },
        {
          id: 'desktop-cta',
          kind: 'cta',
          visible: true,
          data: {
            eyebrow: 'PC release next',
            title: 'Android first. Desktop follows.',
            body: 'The phone preview is ready to test now. Desktop Daylights is built in source and will become the next slim release after feedback.',
            primaryLabel: 'Android preview notes',
            primaryHref: 'page:download',
            secondaryLabel: 'GitHub source',
            secondaryHref: GITHUB_URL,
            note: 'No fake launch dates — the next release follows the phone test.'
          }
        }
      ]
    },
    {
      id: 'privacy',
      label: 'Privacy',
      navLabel: 'Privacy',
      sections: [
        {
          id: 'privacy-hero',
          kind: 'hero',
          visible: true,
          data: {
            eyebrow: 'Privacy by architecture',
            line1: 'Your frames',
            line2: 'stay',
            accent: 'yours.',
            body: 'LocalPilot Vision is built so the default path never needs a cloud vision call. Here is exactly what that means.',
            primaryLabel: 'See how it works',
            primaryHref: 'page:home',
            secondaryLabel: 'Read the source',
            secondaryHref: GITHUB_URL,
            note: 'Local inference · optional text sync · explicit image sharing',
            media: 'none'
          }
        },
        {
          id: 'privacy-promises',
          kind: 'boxes',
          visible: true,
          data: {
            eyebrow: 'Three plain promises',
            title: 'Short enough to remember.',
            intro: '',
            variant: 'cards',
            boxes: [
              {
                id: 'privacy-promises-1',
                kicker: 'Local by default',
                title: 'Inference stays on device',
                body: 'VisionPsy2-850M reads images on your phone or computer. There is no vision API and no hidden fallback.'
              },
              {
                id: 'privacy-promises-2',
                kicker: 'Sync is optional',
                title: 'You choose what moves',
                body: 'Linking phone and desktop is opt-in. Conversation text can sync; photos stay local unless you share them.'
              },
              {
                id: 'privacy-promises-3',
                kicker: 'Clear means gone',
                title: 'Deleting is real',
                body: 'Deleting a session removes its photos and edits from this device. Clearing local data also signs you out.'
              }
            ]
          }
        },
        {
          id: 'privacy-faq',
          kind: 'boxes',
          visible: true,
          data: {
            eyebrow: 'Plain answers',
            title: 'Questions people actually ask.',
            intro: '',
            variant: 'list',
            boxes: [
              {
                id: 'privacy-faq-1',
                title: 'Does my photo leave my phone?',
                body: 'No — not for inference. It leaves only if you explicitly share it in a handoff, and only after you tick it and confirm.'
              },
              {
                id: 'privacy-faq-2',
                title: 'What does the local seal mean?',
                body: 'That inference ran on this device. It appears only where that is true, never as decoration.'
              },
              {
                id: 'privacy-faq-3',
                title: 'Can I edit an answer?',
                body: 'Yes. Edits are stored beside the original model output, so you can always review what changed and when.'
              },
              {
                id: 'privacy-faq-4',
                title: 'Can LocalPilot run commands?',
                body: 'No. Suggested commands are copied only, after confirmation. Nothing is executed, and no UI is automated.'
              }
            ]
          }
        },
        {
          id: 'privacy-cta',
          kind: 'cta',
          visible: true,
          data: {
            eyebrow: 'Keep it local',
            title: 'Private by default, not by promise.',
            body: 'Read the architecture, inspect the local model path, or try the Android preview OTA on your own phone.',
            primaryLabel: 'Download notes',
            primaryHref: 'page:download',
            secondaryLabel: 'GitHub source',
            secondaryHref: GITHUB_URL,
            note: 'Inference on device · storage under app data · safe actions only'
          }
        }
      ]
    },
    {
      id: 'download',
      label: 'Download',
      navLabel: 'Download',
      sections: [
        {
          id: 'download-hero',
          kind: 'hero',
          visible: true,
          data: {
            eyebrow: 'Get LocalPilot Vision',
            line1: 'Try it',
            line2: 'on your',
            accent: 'phone first.',
            body: 'The Daylights Android preview is live as an over-the-air update for the installed preview app. Desktop Daylights follows after phone feedback.',
            primaryLabel: 'Open GitHub',
            primaryHref: GITHUB_URL,
            secondaryLabel: 'Read update notes',
            secondaryHref: UPDATES_DOC,
            note: 'One bundle covers preview runtimes 0.1.0, 0.2.0, 0.3.0 and 0.4.0.',
            media: 'none'
          }
        },
        {
          id: 'download-platforms',
          kind: 'boxes',
          visible: true,
          data: {
            eyebrow: 'Choose your surface',
            title: 'Phone now. Desktop next.',
            intro: 'The Android update is live. The public desktop build below is still 0.1.1 with the previous UI.',
            variant: 'platforms',
            boxes: [
              {
                id: 'download-platforms-1',
                kicker: 'Android',
                title: 'Preview OTA',
                body: 'Open the installed 0.4.0 preview app → Settings → App updates → Check for updates. Runtimes 0.1.0–0.4.0 receive the same Daylights bundle.',
                actionLabel: 'Update notes',
                actionHref: UPDATES_DOC
              },
              {
                id: 'download-platforms-2',
                kicker: 'Windows',
                title: 'Desktop 0.1.1',
                body: 'Slim x64 installer, 282 MB, currently the previous UI. Daylights desktop ships next after the phone test.',
                actionLabel: 'Download Windows',
                actionHref: WIN_URL
              },
              {
                id: 'download-platforms-3',
                kicker: 'Linux',
                title: 'AppImage 0.1.1',
                body: 'x64 AppImage, 351 MB, currently the previous UI. Daylights desktop ships next after the phone test.',
                actionLabel: 'Download Linux',
                actionHref: LINUX_URL
              }
            ]
          }
        },
        {
          id: 'download-notes',
          kind: 'boxes',
          visible: true,
          data: {
            eyebrow: 'Before you start',
            title: 'A few honest notes.',
            intro: '',
            variant: 'list',
            boxes: [
              {
                id: 'download-notes-1',
                title: 'The model is not bundled',
                body: 'Desktop downloads VisionPsy2-850M once (about 550 MB) and reuses it across updates. The phone app uses its existing local model cache.'
              },
              {
                id: 'download-notes-2',
                title: 'The preview installer is unsigned',
                body: 'Windows SmartScreen may warn on 0.1.1. Choose More info → Run anyway if you trust the build, or wait for the next signed release.'
              },
              {
                id: 'download-notes-3',
                title: 'Phone and desktop link with consent',
                body: 'Pair once with a QR code. Text handoff is on after pairing; photos upload only when you explicitly tick them.'
              }
            ]
          }
        },
        {
          id: 'download-cta',
          kind: 'cta',
          visible: true,
          data: {
            eyebrow: 'Next step',
            title: 'See it. Know it. Keep it local.',
            body: 'Start on your phone now. The desktop Daylights release is next, once the phone test is done.',
            primaryLabel: 'Android preview steps',
            primaryHref: UPDATES_DOC,
            secondaryLabel: 'GitHub source',
            secondaryHref: GITHUB_URL,
            note: 'Docs · docs/UPDATES.md · Design · Daylights Optics'
          }
        }
      ]
    }
  ]
}

export const SECTION_KIND_LABEL: Record<SectionKind, string> = {
  hero: 'Hero',
  split: 'Split story',
  boxes: 'Box writeups',
  cta: 'CTA band'
}

export function cloneSite(site: SiteState): SiteState {
  return JSON.parse(JSON.stringify(site)) as SiteState
}

export function sectionTitle(section: Section): string {
  if (section.kind === 'hero') return `${section.data.line1} ${section.data.accent}`.trim()
  return section.data.title || SECTION_KIND_LABEL[section.kind]
}

export function makeBox(variant: BoxVariant, index = 1): BoxItem {
  if (variant === 'steps') {
    return {
      id: newId('box'),
      title: `New step ${index}`,
      body: 'Write what happens here in one or two plain sentences.'
    }
  }
  if (variant === 'platforms') {
    return {
      id: newId('box'),
      kicker: 'Platform',
      title: 'New download',
      body: 'Describe what is available on this platform and what to expect.',
      actionLabel: 'Open link',
      actionHref: GITHUB_URL
    }
  }
  if (variant === 'list') {
    return {
      id: newId('box'),
      title: 'A new question?',
      body: 'Write a direct answer here.'
    }
  }
  return {
    id: newId('box'),
    kicker: 'New box',
    title: 'New box writeup',
    body: 'Write what this box should say. Keep it short and clear.'
  }
}

export function makeSection(kind: SectionKind): Section {
  const id = newId('section')
  if (kind === 'hero') {
    return {
      id,
      kind,
      visible: true,
      data: {
        eyebrow: 'New page',
        line1: 'A clear',
        line2: 'new',
        accent: 'headline.',
        body: 'Write the short introduction for this page here.',
        primaryLabel: 'Primary action',
        primaryHref: 'page:download',
        secondaryLabel: 'Secondary',
        secondaryHref: GITHUB_URL,
        note: 'A small supporting note goes here.',
        media: 'none'
      }
    }
  }
  if (kind === 'split') {
    return {
      id,
      kind,
      visible: true,
      data: {
        eyebrow: 'New story',
        title: 'A split section with proof.',
        body: 'Explain one idea on the left and show the product on the right. Keep the paragraph short.',
        points: [
          { id: newId('point'), text: 'First supporting point' },
          { id: newId('point'), text: 'Second supporting point' }
        ],
        media: 'notes',
        flip: false
      }
    }
  }
  if (kind === 'cta') {
    return {
      id,
      kind,
      visible: true,
      data: {
        eyebrow: 'Next',
        title: 'One clear next step.',
        body: 'Tell the visitor exactly what to do next, without hype.',
        primaryLabel: 'Get the app',
        primaryHref: 'page:download',
        secondaryLabel: 'GitHub source',
        secondaryHref: GITHUB_URL,
        note: 'One short proof line.'
      }
    }
  }
  return {
    id,
    kind: 'boxes',
    visible: true,
    data: {
      eyebrow: 'New section',
      title: 'A few box writeups.',
      intro: 'Optional short introduction for this row.',
      variant: 'cards',
      boxes: [makeBox('cards', 1), makeBox('cards', 2)]
    }
  }
}

export function isValidSite(raw: unknown): raw is SiteState {
  if (!raw || typeof raw !== 'object') return false
  const candidate = raw as Partial<SiteState>
  if (candidate.version !== 1) return false
  if (!candidate.chrome || typeof candidate.chrome !== 'object') return false
  if (!Array.isArray(candidate.pages) || candidate.pages.length !== 5) return false
  const allowed = new Set(['hero', 'split', 'boxes', 'cta'])
  for (const page of candidate.pages) {
    if (!page || typeof page !== 'object') return false
    if (typeof page.id !== 'string' || typeof page.label !== 'string' || typeof page.navLabel !== 'string') {
      return false
    }
    if (!Array.isArray(page.sections)) return false
    for (const section of page.sections) {
      if (!section || typeof section.id !== 'string' || !allowed.has(section.kind)) return false
      if (typeof section.visible !== 'boolean' || !section.data || typeof section.data !== 'object') return false
    }
  }
  return true
}

export function loadSavedSite(): SiteState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed: unknown = JSON.parse(raw)
    return isValidSite(parsed) ? parsed : null
  } catch {
    return null
  }
}

export function buildBrief(site: SiteState, pageId: PageId, viewport: Viewport): string {
  const page = site.pages.find((item) => item.id === pageId) ?? site.pages[0]!
  const lines: string[] = []
  lines.push(`# LocalPilot Vision Web Studio — change brief`)
  lines.push('')
  lines.push(`Page: ${page.label} (${page.id})`)
  lines.push(`Preview: ${viewport === 'mobile' ? 'Mobile 430px' : 'Desktop 1440px'}`)
  lines.push('')
  lines.push('## Sections in order')
  page.sections.forEach((section, index) => {
    const state = section.visible ? 'visible' : 'HIDDEN'
    lines.push(`${index + 1}. [${state}] ${SECTION_KIND_LABEL[section.kind]} — “${sectionTitle(section)}”`)
    if (section.kind === 'boxes') {
      lines.push(`   ${section.data.boxes.length} box${section.data.boxes.length === 1 ? '' : 'es'}: ${section.data.boxes.map((box) => box.title).join(' · ') || '(none)'}`)
    }
    if (section.kind === 'split') {
      lines.push(`   ${section.data.points.length} point${section.data.points.length === 1 ? '' : 's'} · media: ${section.data.media}`)
    }
    if (section.kind === 'hero') {
      lines.push(`   media: ${section.data.media}`)
    }
  })
  lines.push('')
  lines.push('## Handoff')
  lines.push('Attach the downloaded PNG and the written JSON state with this brief, then describe what to change.')
  return lines.join('\n')
}
