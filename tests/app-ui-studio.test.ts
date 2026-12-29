import { describe, expect, it } from 'vitest'
import {
  ARTBOARD,
  DESKTOP_BASE_PARTS,
  SCREENS,
  STORAGE_KEY,
  buildBrief,
  createInitialState,
  desktopChromeTexts,
  getScreen,
  isValidState,
  type StudioState
} from '../apps/studio/src/screens'

describe('LocalPilot Vision App UI Studio data', () => {
  it('defines the real Android and desktop app screens', () => {
    const mobile = SCREENS.filter((screen) => screen.platform === 'mobile')
    const desktop = SCREENS.filter((screen) => screen.platform === 'desktop')
    expect(mobile.map((screen) => screen.id)).toEqual([
      'm-home',
      'm-chat',
      'm-history',
      'm-settings',
      'm-welcome',
      'm-orb'
    ])
    expect(mobile.map((screen) => screen.label)).toEqual([
      'Home',
      'Chat',
      'History',
      'Settings',
      'Welcome',
      'Screen orb'
    ])
    expect(ARTBOARD.mobile).toEqual({ width: 360, height: 760 })
    expect(ARTBOARD.desktop).toEqual({ width: 1280, height: 860 })
    expect(desktop.map((screen) => screen.id)).toEqual([
      'd-assistant',
      'd-intake',
      'd-result',
      'd-history',
      'd-notes',
      'd-night',
      'd-settings'
    ])
    expect(new Set(SCREENS.map((screen) => screen.id)).size).toBe(SCREENS.length)
    for (const screen of SCREENS) {
      expect(screen.parts.length).toBeGreaterThanOrEqual(4)
      expect(new Set(screen.parts.map((part) => part.id)).size).toBe(screen.parts.length)
      expect(Object.keys(screen.texts).length).toBeGreaterThan(4)
      expect(screen.label.length).toBeGreaterThan(1)
      expect(screen.caption.length).toBeGreaterThan(3)
    }
    expect(SCREENS.filter((screen) => screen.theme === 'night').map((screen) => screen.id)).toEqual([
      'd-night'
    ])
  })

  it('mirrors the LocalPilot Vision Home Android design copy', () => {
    const home = getScreen('m-home')
    const chat = getScreen('m-chat')
    const history = getScreen('m-history')
    const settings = getScreen('m-settings')
    expect(home.texts).toMatchObject({
      brand: 'LocalPilot Vision',
      badge: 'On-device',
      title: 'Photo scanner',
      scan: 'Scan photo',
      import: 'Import from library',
      orbTitle: 'Screen orb',
      desktopTitle: 'Desktop link',
      recentTitle: 'Recent scans',
      empty: 'No scans yet'
    })
    expect(chat.texts).toMatchObject({
      title: 'New capture',
      question: 'What this?',
      author: 'LocalPilot Vision',
      authorMeta: 'On-device',
      placeholder: 'Ask about this photo'
    })
    expect(history.texts).toMatchObject({
      today: 'Today',
      yesterday: 'Yesterday',
      c1Meta: 'Incomplete · 1h ago',
      c2Title: 'New capture'
    })
    expect(settings.texts).toMatchObject({
      aiTitle: 'On-device AI',
      aiSub: 'Not set up',
      aiAction: 'Set up',
      syncSub: 'Text only',
      stat4Value: '1.6 MB',
      clear: 'Clear sessions and photos',
      update: 'Check for updates'
    })
  })

  it('carries the shared desktop chrome copy onto the full desktop windows', () => {
    const chrome = desktopChromeTexts('History')
    expect(chrome['topbar.page']).toBe('History')
    expect(chrome['rail.model']).toBe('Local model')
    for (const screen of SCREENS.filter(
      (entry) =>
        entry.platform === 'desktop' && entry.id !== 'd-settings' && entry.id !== 'd-notes'
    )) {
      expect(screen.texts['rail.brand']).toBe('LocalPilot Vision')
      expect(screen.texts['rail.seal']).toBe('Kept on this device')
      expect(screen.texts['topbar.brand']).toBe('LocalPilot Vision')
    }
    expect(DESKTOP_BASE_PARTS.map((part) => part.id)).toContain('rail_footer')
  })

  it('creates, validates and rejects studio state', () => {
    const initial = createInitialState()
    expect(initial).toEqual({ version: 1, screens: {} })
    expect(isValidState(initial)).toBe(true)
    expect(
      isValidState({
        version: 1,
        screens: { 'm-home': { texts: { title: 'Hi' }, hidden: { orb_row: true } } }
      })
    ).toBe(true)
    expect(isValidState(null)).toBe(false)
    expect(isValidState({ version: 2, screens: {} })).toBe(false)
    expect(isValidState({ version: 1, screens: [] })).toBe(false)
    expect(isValidState({ version: 1, screens: { 'm-home': { texts: null } } })).toBe(false)
    expect(isValidState({ version: 1, screens: { 'm-home': { hidden: 'yes' } } })).toBe(false)
    expect(isValidState({ version: 1, screens: { 'm-home': { texts: { title: 4 } } } })).toBe(false)
    expect(isValidState({ version: 1, screens: { 'm-home': { hidden: { orb_row: 'yes' } } } })).toBe(
      false
    )
  })

  it('builds an app UI change brief from hidden components and edited copy', () => {
    const home = getScreen('m-home')
    const state: StudioState = {
      version: 1,
      screens: {
        'm-home': {
          texts: { title: 'What is on my screen?' },
          hidden: { orb_row: true, recent: true }
        }
      }
    }
    const brief = buildBrief(state, home)
    expect(brief).toContain('# LocalPilot Vision App UI — change brief')
    expect(brief).toContain('Platform: Android app')
    expect(brief).toContain('Screen: Home — Photo scanner · capture')
    expect(brief).toContain('[REMOVED] Screen orb toggle row (orb_row)')
    expect(brief).toContain('[REMOVED] Recent scans + empty state (recent)')
    expect(brief).toContain('[visible] Photo scanner heading (title)')
    expect(brief).toContain('title: "What is on my screen?"')
    expect(brief).not.toContain('brand:')
    expect(brief).toContain('Attach the exported PNG and the JSON state')

    const untouched = getScreen('d-assistant')
    expect(buildBrief(createInitialState(), untouched)).toContain('Platform: Desktop app')
    expect(buildBrief(createInitialState(), untouched)).toContain('(no text edits on this screen yet)')
  })

  it('falls back to the first screen and exposes a stable storage key', () => {
    expect(getScreen('unknown').id).toBe('m-home')
    expect(STORAGE_KEY).toBe('lp-app-ui-studio-v2')
  })
})
