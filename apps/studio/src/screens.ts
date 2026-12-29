export type Platform = 'mobile' | 'desktop'

export interface PartDef {
  id: string
  label: string
}

export interface ScreenDef {
  id: string
  platform: Platform
  label: string
  caption: string
  theme?: 'light' | 'night'
  parts: PartDef[]
  texts: Record<string, string>
}

export interface ScreenDraft {
  texts: Record<string, string>
  hidden: Record<string, boolean>
}

export interface StudioState {
  version: 1
  screens: Record<string, ScreenDraft>
}

export const STORAGE_KEY = 'lp-app-ui-studio-v2'

export const ARTBOARD = {
  mobile: { width: 360, height: 760 },
  desktop: { width: 1280, height: 860 }
} as const

const MOBILE_TABS = { tab1: 'Assistant', tab2: 'History', tab3: 'Settings' } as const

export const DESKTOP_BASE_PARTS: PartDef[] = [
  { id: 'rail_brand', label: 'Rail — brand' },
  { id: 'rail_new', label: 'Rail — New capture' },
  { id: 'rail_nav', label: 'Rail — workspace nav' },
  { id: 'rail_connections', label: 'Rail — connections' },
  { id: 'rail_footer', label: 'Rail — local seal + model' },
  { id: 'topbar', label: 'Top bar' }
]

export function desktopChromeTexts(pageTitle: string): Record<string, string> {
  return {
    'topbar.brand': 'LocalPilot Vision',
    'topbar.page': pageTitle,
    'topbar.link': 'Link phone',
    'topbar.scan': 'Quick scan',
    'topbar.kbd': 'Ctrl+Shift+Space',
    'rail.brand': 'LocalPilot Vision',
    'rail.brandSub': 'Private visual instrument',
    'rail.new': 'New capture',
    'rail.newKbd': 'Ctrl N',
    'rail.workspace': 'Workspace',
    'rail.connections': 'Connections',
    'rail.nav1': 'Assistant',
    'rail.nav2': 'History',
    'rail.nav3': 'Activity',
    'rail.phone': 'Phone link',
    'rail.phoneSub': 'Set up linking',
    'rail.inbox': 'Handoff inbox',
    'rail.inboxSub': 'From your phone',
    'rail.settings': 'Settings',
    'rail.settingsSub': 'Model, sync, storage',
    'rail.seal': 'Kept on this device',
    'rail.sealSub': 'Saved locally',
    'rail.model': 'Local model',
    'rail.modelSub': 'VisionPsy2-850M ready',
    'rail.saved': 'Saved on this computer'
  }
}

const desktopAssistantTexts: Record<string, string> = {
  ...desktopChromeTexts('Assistant'),
  tagline: 'See it. Know it. Keep it local.',
  title: 'What do you see?',
  body: 'Scan your screen for an answer over any app, or bring a window or image here. Everything is explained privately on this computer.',
  ready: 'Ready locally',
  localSeal: 'Kept on this computer',
  instrumentLabel: 'Screen scan',
  instrumentStatus: 'Daylights optics',
  noteTop: 'Aperture open',
  noteBottom: 'Screen → field notes',
  scanCta: 'Quick scan',
  scanHint: 'Answer pops up over your current app',
  scanKbd: 'Ctrl+Shift+Space',
  action1: 'Observe screen',
  action2: 'Choose window',
  action3: 'Attach image',
  orbTitle: 'Screen orb',
  orbBody: 'On · appears over other apps · tap the orb or press Ctrl+Shift+Space anywhere.',
  orbAction: 'Turn off',
  phoneTitle: 'Phone link',
  phoneBody: 'Connect sync once to pair your phone and send sessions.',
  phoneAction: 'Set up linking',
  modelTitle: 'Local model',
  modelBody: 'VisionPsy2-850M · ready on this computer · screenshots stay local',
  modelAction: 'Model details'
}

const desktopAssistantParts: PartDef[] = [
  ...DESKTOP_BASE_PARTS,
  { id: 'hero', label: 'Hero copy + local status' },
  { id: 'instrument', label: 'Instrument stage + shutter' },
  { id: 'home_actions', label: 'Capture action row' },
  { id: 'row_orb', label: 'Status row — Screen orb' },
  { id: 'row_phone', label: 'Status row — Phone link' },
  { id: 'row_model', label: 'Status row — Local model' }
]

export const SCREENS: ScreenDef[] = [
  /* ------------------------------------------------------------------ */
  /* ANDROID — LocalPilot Vision dark instrument UI                      */
  /* ------------------------------------------------------------------ */
  {
    id: 'm-home',
    platform: 'mobile',
    label: 'Home',
    caption: 'Photo scanner · capture',
    parts: [
      { id: 'header', label: 'Brand header + On-device pill' },
      { id: 'title', label: 'Photo scanner heading' },
      { id: 'scan', label: 'Scan photo button' },
      { id: 'import', label: 'Import from library button' },
      { id: 'orb_row', label: 'Screen orb toggle row' },
      { id: 'desktop_row', label: 'Desktop link row' },
      { id: 'recent', label: 'Recent scans + empty state' },
      { id: 'tabs', label: 'Bottom tabs' }
    ],
    texts: {
      brand: 'LocalPilot Vision',
      badge: 'On-device',
      title: 'Photo scanner',
      scan: 'Scan photo',
      import: 'Import from library',
      orbTitle: 'Screen orb',
      desktopTitle: 'Desktop link',
      recentTitle: 'Recent scans',
      empty: 'No scans yet',
      ...MOBILE_TABS
    }
  },
  {
    id: 'm-chat',
    platform: 'mobile',
    label: 'Chat',
    caption: 'New capture · photo, question, answer + composer',
    parts: [
      { id: 'header', label: 'New capture header' },
      { id: 'photo', label: 'Captured photo' },
      { id: 'question', label: 'Question bubble' },
      { id: 'answer', label: 'Local answer' },
      { id: 'actions', label: 'Copy / Share / Edit row' },
      { id: 'composer', label: 'Follow-up composer' }
    ],
    texts: {
      title: 'New capture',
      question: 'What this?',
      author: 'LocalPilot Vision',
      authorMeta: 'On-device',
      answer:
        'This is a close-up photo of a hand, appearing dirty and blurred, with fingers spread out. The background shows a cluttered indoor setting with yellow patterned fabric and dark surroundings. Since the image is blurry and dark, details are hard to see clearly. Can you tell more about what this might show?',
      copy: 'Copy',
      share: 'Share',
      edit: 'Edit',
      placeholder: 'Ask about this photo'
    }
  },
  {
    id: 'm-history',
    platform: 'mobile',
    label: 'History',
    caption: 'Recent scans grouped Today / Yesterday',
    parts: [
      { id: 'header', label: 'History heading' },
      { id: 'today', label: 'Today group + two scan cards' },
      { id: 'yesterday', label: 'Yesterday group + scan card' },
      { id: 'tabs', label: 'Bottom tabs' }
    ],
    texts: {
      title: 'History',
      today: 'Today',
      c1Title: 'What this',
      c1Preview: 'Waiting for result',
      c1Meta: 'Incomplete · 1h ago',
      c2Title: 'New capture',
      c2Preview: 'This is a close-up photo of a hand, appearing dirty and blurred',
      c2Meta: '1h ago',
      yesterday: 'Yesterday',
      c3Title: 'What this?',
      c3Preview: 'This is a close-up photo of a hand, appearing dirty and blurred',
      c3Meta: '1d ago',
      ...MOBILE_TABS
    }
  },
  {
    id: 'm-settings',
    platform: 'mobile',
    label: 'Settings',
    caption: 'Local AI, orb, sync, storage + updates',
    parts: [
      { id: 'header', label: 'Settings heading' },
      { id: 'ai_row', label: 'On-device AI row + Set up pill' },
      { id: 'orb_row', label: 'Screen orb toggle row' },
      { id: 'sync_row', label: 'Sync sessions toggle row' },
      { id: 'desktop_row', label: 'Desktop link row' },
      { id: 'storage', label: 'Storage stats + clear action' },
      { id: 'updates', label: 'Check for updates row' },
      { id: 'footer', label: 'Version line' },
      { id: 'tabs', label: 'Bottom tabs' }
    ],
    texts: {
      title: 'Settings',
      aiTitle: 'On-device AI',
      aiSub: 'Not set up',
      aiAction: 'Set up',
      orbTitle: 'Screen orb',
      syncTitle: 'Sync sessions',
      syncSub: 'Text only',
      desktopTitle: 'Desktop link',
      desktopSub: 'Not set up',
      stat1Value: '1',
      stat1Label: 'Sessions',
      stat2Value: '2',
      stat2Label: 'Entries',
      stat3Value: '1',
      stat3Label: 'Photos',
      stat4Value: '1.6 MB',
      stat4Label: 'Used',
      clear: 'Clear sessions and photos',
      update: 'Check for updates',
      version: 'LocalPilot Vision 0.4.0 · VisionPsy2-850M · Apache-2.0',
      ...MOBILE_TABS
    }
  },
  {
    id: 'm-welcome',
    platform: 'mobile',
    label: 'Welcome',
    caption: 'First-run welcome',
    parts: [
      { id: 'brand', label: 'Brand row' },
      { id: 'instrument', label: 'Lens panel' },
      { id: 'title', label: 'Headline' },
      { id: 'body', label: 'Intro copy' },
      { id: 'start', label: 'Start button' },
      { id: 'privacy', label: 'Privacy note' }
    ],
    texts: {
      brand: 'LocalPilot Vision',
      noteTop: 'On-device',
      noteBottom: 'On this phone',
      title: 'See it. Know it.\nKeep it local.',
      body: 'Take a photo, choose an image, or scan your screen. Get a clear answer on this phone, privately.',
      start: 'Start with a photo',
      privacy: 'Works on this phone. Your photos stay private.'
    }
  },
  {
    id: 'm-orb',
    platform: 'mobile',
    label: 'Screen orb',
    caption: 'Floating lens + result sheet',
    parts: [
      { id: 'background', label: 'App underneath + dim' },
      { id: 'orb', label: 'Floating lens' },
      { id: 'sheet_header', label: 'Result sheet header' },
      { id: 'sheet_answer', label: 'Result sheet answer' },
      { id: 'sheet_actions', label: 'Result sheet actions + privacy' }
    ],
    texts: {
      underTitle: 'Wardrobe',
      underSub: 'Care guide',
      orbNote: 'tap lens · scans once',
      sheetTitle: 'Screen result',
      sheetAnswer:
        'Machine wash warm at 40°C. Do not bleach. Line dry in shade — do not tumble dry; warm iron.',
      copy: 'Copy',
      open: 'Open in LocalPilot',
      privacy: 'Kept on this phone'
    }
  },

  /* ------------------------------------------------------------------ */
  /* DESKTOP                                                             */
  /* ------------------------------------------------------------------ */
  {
    id: 'd-assistant',
    platform: 'desktop',
    label: 'Assistant',
    caption: 'Home · viewfinder stage',
    parts: desktopAssistantParts,
    texts: desktopAssistantTexts
  },
  {
    id: 'd-intake',
    platform: 'desktop',
    label: 'Capture intake',
    caption: 'New observation · evidence + question',
    parts: [
      ...DESKTOP_BASE_PARTS,
      { id: 'intake_head', label: 'Intake header' },
      { id: 'intake_evidence', label: 'Evidence print + context' },
      { id: 'intake_form', label: 'Question form + actions' }
    ],
    texts: {
      ...desktopChromeTexts('Assistant'),
      intakeEyebrow: 'New observation',
      intakeTitle: 'Ask about this capture.',
      intakeBody: 'Add a question, or leave it empty for a clear explanation of what is shown.',
      evidenceCaption: 'Entire screen',
      evidenceMeta: '1440×960',
      evidenceClear: 'Clear',
      contextText: 'New screen content captured',
      contextMeta: 'Entire screen · 1440×960',
      formLabel: 'What do you want to know?',
      formPlaceholder: 'Optional — leave empty to explain what is shown.',
      tool1: 'Attach image',
      tool2: 'Observe again',
      tool3: 'Change window',
      discard: 'Discard',
      analyze: 'Analyze capture'
    }
  },
  {
    id: 'd-result',
    platform: 'desktop',
    label: 'Observation sheet',
    caption: 'Session result · evidence + answer',
    parts: [
      ...DESKTOP_BASE_PARTS,
      { id: 'session_head', label: 'Session header' },
      { id: 'user_message', label: 'You asked + evidence print' },
      { id: 'assistant_message', label: 'Answer + actions' },
      { id: 'session_footer', label: 'Follow-up footer' }
    ],
    texts: {
      ...desktopChromeTexts('Assistant'),
      sheetLabel: 'Observation sheet',
      sessionTitle: 'Receipt at Field & Grain',
      sendPhone: 'Send to phone',
      sync: 'Sync now',
      evidenceCaption: 'receipt.jpg · 184 KB · local',
      shareImage: 'Share image…',
      asked: 'You asked',
      time: '09:42',
      question: 'What does this receipt say I paid for?',
      author: 'LocalPilot Vision',
      seal: 'Local',
      modelMeta: 'VisionPsy2-850M · 4.2 s',
      answer:
        'Three items: an oat latte (4.80), sourdough toast (7.50) and a filter coffee (3.20). The total is 15.50, paid by card ending 4821.',
      copy: 'Copy',
      saveNote: 'Save note',
      edit: 'Edit answer',
      followup: 'Follow up on this capture',
      savedNote: 'Saved in History on this computer'
    }
  },
  {
    id: 'd-history',
    platform: 'desktop',
    label: 'Contact sheet',
    caption: 'History + selected observation',
    parts: [
      ...DESKTOP_BASE_PARTS,
      { id: 'history_list', label: 'Contact sheet list' },
      { id: 'history_workspace_head', label: 'Workspace header' },
      { id: 'history_evidence', label: 'Workspace evidence print' },
      { id: 'history_qa', label: 'Workspace question + answer' },
      { id: 'history_followup', label: 'Workspace follow-up footer' }
    ],
    texts: {
      ...desktopChromeTexts('History'),
      historyEyebrow: 'Contact sheet',
      historyTitle: 'Sessions',
      historyCount: '4',
      historySub: 'Every observed frame and answer, kept on this computer.',
      card1Index: '01',
      card1Title: 'Receipt at Field & Grain',
      card1Meta: '2 min ago · Answer ready',
      card2Index: '02',
      card2Title: 'Identify this plant',
      card2Meta: 'Yesterday · Answer ready',
      card3Index: '03',
      card3Title: 'Care label meaning',
      card3Meta: 'Monday · Answer ready',
      card4Index: '04',
      card4Title: 'Blocked sync dialog',
      card4Meta: 'Sunday · Answer ready',
      wsSheet: 'Observation sheet',
      wsTitle: 'Receipt at Field & Grain',
      wsSend: 'Send to phone',
      wsSync: 'Sync now',
      wsEvidenceCaption: 'receipt.jpg · 184 KB · local',
      wsShare: 'Share image…',
      wsAsked: 'You asked',
      wsTime: '09:42',
      wsQuestion: 'What does this receipt say I paid for?',
      wsAuthor: 'LocalPilot Vision',
      wsSeal: 'Local',
      wsModelMeta: 'VisionPsy2-850M · 4.2 s',
      wsAnswer:
        'Three items: an oat latte (4.80), sourdough toast (7.50) and a filter coffee (3.20). The total is 15.50, paid by card ending 4821.',
      wsCopy: 'Copy',
      wsEdit: 'Edit answer',
      wsFollowup: 'Follow up on this capture',
      wsSaved: 'Saved in History on this computer'
    }
  },
  {
    id: 'd-notes',
    platform: 'desktop',
    label: 'Field notes',
    caption: 'Floating overlay over another app',
    parts: [
      { id: 'backdrop', label: 'App behind + dim' },
      { id: 'orb', label: 'Floating Daylights lens' },
      { id: 'fn_head', label: 'Proof header' },
      { id: 'fn_question', label: 'You asked block' },
      { id: 'fn_answer', label: 'Answer' },
      { id: 'fn_footer', label: 'Local meta + actions' },
      { id: 'fn_composer', label: 'Follow-up composer' }
    ],
    texts: {
      fnTitle: 'Field notes',
      fnSource: 'Entire screen · cached frame reused',
      fnAsked: 'You asked',
      fnQuestion: 'Explain what is on this screen and what I should know.',
      fnAnswer:
        'A sync error is blocking the folder. Your edits are safe on this computer. Choose “Sign in again” to resume syncing, or “Later” to keep working offline.',
      fnMeta: 'On this computer · VisionPsy2-850M · 4.2 s',
      fnCopy: 'Copy',
      fnOpen: 'Open in app',
      fnPlaceholder: 'Ask a follow-up…',
      fnSend: 'Send'
    }
  },
  {
    id: 'd-night',
    platform: 'desktop',
    label: 'Night Optics',
    caption: 'Assistant in Night Optics',
    theme: 'night',
    parts: desktopAssistantParts,
    texts: { ...desktopAssistantTexts }
  },
  {
    id: 'd-settings',
    platform: 'desktop',
    label: 'Settings',
    caption: 'Settings & diagnostics · Local AI',
    parts: [
      { id: 'settings_header', label: 'Modal header' },
      { id: 'settings_nav', label: 'Settings nav' },
      { id: 'active_model', label: 'Active model card' },
      { id: 'model_cache', label: 'Model cache card' },
      { id: 'runtime_status', label: 'Runtime status card' },
      { id: 'settings_footer', label: 'Modal footer' }
    ],
    texts: {
      settingsTitle: 'Settings & diagnostics',
      settingsSub: 'Local AI, optional sync, privacy controls, and runtime details.',
      nav1: 'General',
      nav2: 'Local AI',
      nav3: 'Sync & pairing',
      nav4: 'Privacy & safety',
      nav5: 'Diagnostics',
      activeTitle: 'Active model',
      activeBadge: 'Runs locally',
      activeRow1Label: 'Model',
      activeRow1Value: 'VisionPsy2-850M',
      activeRow2Label: 'Quantization',
      activeRow2Value: 'Q4_K_M (imat GGUF) + Q8_0 vision projector',
      activeRow3Label: 'Runtime',
      activeRow3Value: '@qvac/sdk@0.27.0 (llama.cpp local)',
      activeRow4Label: 'Compute device',
      activeRow4Value: 'cpu',
      activeRow5Label: 'Model source',
      activeRow5Value: 'Local GGUF files',
      activeRow6Label: 'License / source',
      activeRow6Value: 'Apache-2.0 · model card',
      cacheTitle: 'Model cache (one-time download)',
      cacheBadge: 'Cached',
      cacheBody:
        'Model files live in your application data folder, outside the installed app. App updates reuse this cache and never re-download the model.',
      cacheRow1Label: 'Cache source',
      cacheRow1Value: 'Repository .models (development)',
      cacheRow2Label: 'Cache folder',
      cacheRow2Value: '/tmp/aura/models',
      cacheRow3Label: 'Cached size',
      cacheRow3Value: '550.6 MB / 550.6 MB',
      cacheFoot: 'Active files: VisionPsy2-850M-q4_k_m-imat.gguf, mmproj-VisionPsy2-850M-q8.gguf',
      runtimeTitle: 'Runtime status',
      runtimeBadge: 'Idle',
      runtimeBody:
        'The model is not loaded yet. It loads on this computer the first time you send an image, or you can load it now.',
      loadModel: 'Load model now',
      refresh: 'Refresh status',
      runtimeFoot:
        'LocalPilot Vision does not silently switch models. The active model is always VisionPsy2-850M for this build.',
      close: 'Close'
    }
  }
]

const SCREEN_MAP = new Map(SCREENS.map((screen) => [screen.id, screen]))

export function getScreen(id: string): ScreenDef {
  return SCREEN_MAP.get(id) ?? SCREENS[0]!
}

export function createInitialState(): StudioState {
  return { version: 1, screens: {} }
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

export function isValidState(raw: unknown): raw is StudioState {
  if (!isPlainRecord(raw)) return false
  const candidate = raw as Partial<StudioState>
  if (candidate.version !== 1 || !isPlainRecord(candidate.screens)) return false
  for (const draft of Object.values(candidate.screens)) {
    if (!isPlainRecord(draft)) return false
    const record = draft as Partial<ScreenDraft>
    if (record.texts !== undefined) {
      if (!isPlainRecord(record.texts)) return false
      if (!Object.values(record.texts).every((value) => typeof value === 'string')) return false
    }
    if (record.hidden !== undefined) {
      if (!isPlainRecord(record.hidden)) return false
      if (!Object.values(record.hidden).every((value) => typeof value === 'boolean')) return false
    }
  }
  return true
}

export function loadSavedState(): StudioState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed: unknown = JSON.parse(raw)
    return isValidState(parsed) ? parsed : null
  } catch {
    return null
  }
}

export function buildBrief(state: StudioState, screen: ScreenDef): string {
  const draft = state.screens[screen.id] ?? { texts: {}, hidden: {} }
  const lines: string[] = []
  lines.push('# LocalPilot Vision App UI — change brief')
  lines.push('')
  lines.push(`Platform: ${screen.platform === 'mobile' ? 'Android app' : 'Desktop app'}`)
  lines.push(`Screen: ${screen.label} — ${screen.caption}`)
  lines.push('')
  lines.push('## Components')
  for (const part of screen.parts) {
    const hidden = Boolean(draft.hidden[part.id])
    lines.push(`${hidden ? '[REMOVED]' : '[visible]'} ${part.label} (${part.id})`)
  }
  const editedKeys = Object.keys(draft.texts).filter((key) => draft.texts[key] !== screen.texts[key])
  lines.push('')
  lines.push('## Edited copy')
  if (editedKeys.length === 0) {
    lines.push('(no text edits on this screen yet)')
  } else {
    for (const key of editedKeys) {
      lines.push(`- ${key}: ${JSON.stringify(draft.texts[key])}`)
    }
  }
  lines.push('')
  lines.push('Attach the exported PNG and the JSON state with this brief.')
  return lines.join('\n')
}
