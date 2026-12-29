import { describe, expect, it } from 'vitest'
import {
  INITIAL_SITE,
  buildBrief,
  cloneSite,
  isValidSite,
  makeBox,
  makeSection,
  sectionTitle
} from '../apps/studio/src/site'

describe('LocalPilot Vision Web Studio data', () => {
  it('ships five complete pages with visible editable sections', () => {
    expect(INITIAL_SITE.pages.map((page) => page.id)).toEqual([
      'home',
      'mobile',
      'desktop',
      'privacy',
      'download'
    ])
    for (const page of INITIAL_SITE.pages) {
      expect(page.sections.length).toBeGreaterThanOrEqual(4)
      expect(page.sections.every((section) => section.visible)).toBe(true)
      expect(page.sections[0]?.kind).toBe('hero')
      expect(page.sections.at(-1)?.kind).toBe('cta')
    }
    const variants = INITIAL_SITE.pages.flatMap((page) =>
      page.sections.flatMap((section) => (section.kind === 'boxes' ? [section.data.variant] : []))
    )
    expect(new Set(variants)).toEqual(new Set(['cards', 'steps', 'list', 'platforms']))
  })

  it('creates a handoff brief that reflects visibility, order, boxes and media', () => {
    const site = cloneSite(INITIAL_SITE)
    const home = site.pages[0]!
    const boxes = home.sections.find((section) => section.kind === 'boxes')
    expect(boxes?.kind).toBe('boxes')
    if (boxes?.kind === 'boxes') boxes.visible = false
    const brief = buildBrief(site, 'home', 'mobile')
    expect(brief).toContain('Page: Home (home)')
    expect(brief).toContain('Preview: Mobile 430px')
    expect(brief).toContain('[HIDDEN] Box writeups — “A clear answer, with the evidence kept close.”')
    expect(brief).toContain('Hero — “See it. Keep it local.”')
    expect(brief).toContain('media: desktop')
    expect(brief).toContain('3 boxes:')
    expect(brief).toContain('Attach the downloaded PNG')
  })

  it('adds new boxes and sections without breaking the state validator', () => {
    const site = cloneSite(INITIAL_SITE)
    const home = site.pages[0]!
    const section = makeSection('boxes')
    home.sections.push(section)
    const custom = makeBox('platforms', 1)
    if (section.kind === 'boxes') section.data.boxes.push(custom)
    expect(isValidSite(site)).toBe(true)
    expect(custom.title).toBe('New download')
    expect(custom.actionHref).toMatch(/^https:\/\//)
    expect(sectionTitle(section)).toBe('A few box writeups.')
    expect(sectionTitle(makeSection('split'))).toBe('A split section with proof.')
  })

  it('rejects malformed JSON exports and accepts cloned studio data', () => {
    expect(isValidSite(cloneSite(INITIAL_SITE))).toBe(true)
    expect(isValidSite(null)).toBe(false)
    expect(isValidSite({ ...cloneSite(INITIAL_SITE), version: 2 })).toBe(false)
    const broken = cloneSite(INITIAL_SITE) as unknown as { pages: Array<{ sections: Array<{ kind: string }> }> }
    broken.pages[0]!.sections[0]!.kind = 'script'
    expect(isValidSite(broken)).toBe(false)
  })
})
