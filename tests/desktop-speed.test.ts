import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { buildPrompt } from '@aura/core'
import {
  DESKTOP_ANSWER_INSTRUCTION,
  DESKTOP_HISTORY_LIMITS,
  DESKTOP_MODEL_CONFIG,
  buildDesktopPrompt
} from '../apps/desktop/electron/shared/vision-config'

const ROOT = resolve(process.cwd(), 'apps/desktop')
const read = (path: string) => readFileSync(resolve(ROOT, path), 'utf8')

describe('desktop fast reply configuration', () => {
  it('uses a compact desktop inference budget and prompt', () => {
    expect(DESKTOP_MODEL_CONFIG.contextSize).toBeLessThanOrEqual(2048)
    expect(DESKTOP_MODEL_CONFIG.imageMaxTokens).toBeLessThanOrEqual(128)
    expect(DESKTOP_MODEL_CONFIG.predictTokens).toBeLessThanOrEqual(64)
    expect(DESKTOP_MODEL_CONFIG.threads).toBeGreaterThanOrEqual(4)
    expect(DESKTOP_MODEL_CONFIG.timeoutMs).toBeLessThanOrEqual(300_000)
    expect(DESKTOP_ANSWER_INSTRUCTION).toMatch(/short sentences/i)
    expect(DESKTOP_ANSWER_INSTRUCTION).toMatch(/25 words/i)
    expect(DESKTOP_HISTORY_LIMITS.maxMessages).toBeLessThanOrEqual(2)
    expect(DESKTOP_HISTORY_LIMITS.maxChars).toBeLessThanOrEqual(1200)

    for (const preset of ['understand', 'read', 'work'] as const) {
      const compact = buildDesktopPrompt(preset, 'What is this?')
      const full = buildPrompt(preset, 'What is this?')
      expect(compact.length).toBeLessThan(full.length)
      expect(compact).toContain('What is this?')
      expect(compact).toContain(DESKTOP_ANSWER_INSTRUCTION)
    }
  })

  it('wires the speed budget, cached backend resolution and persistent helper inference into the desktop app', () => {
    const engine = read('electron/main/vision-engine.ts')
    expect(engine).toContain('DESKTOP_MODEL_CONFIG.contextSize')
    expect(engine).toContain('DESKTOP_MODEL_CONFIG.imageMaxTokens')
    expect(engine).toContain('DESKTOP_MODEL_CONFIG.predictTokens')
    expect(engine).toContain('threads: DESKTOP_MODEL_CONFIG.threads')
    expect(engine).toContain('threadsBatch: DESKTOP_MODEL_CONFIG.threads')
    expect(engine).toContain('promptBuilder: buildDesktopPrompt')
    expect(engine).toContain('saveBackendPreference(device)')
    expect(engine).toContain('onBackendResolved')

    const config = read('electron/main/config.ts')
    expect(config).toContain('readBackendPreference')
    expect(config).toContain('saveBackendPreference')
    expect(config).toContain("return readBackendPreference() ?? 'gpu'")
    expect(config).toContain("if (raw === 'cpu') return 'cpu'")
    expect(read('../../.env.example')).toContain('AURA_MODEL_DEVICE=gpu')

    const provider = read('../../packages/ai/src/qvac/qvac-provider.ts')
    expect(provider).toContain('baseModelConfig.threads')
    expect(provider).toContain('baseModelConfig.threadsBatch')
    expect(provider).toContain("device: 'cpu'")
    expect(provider).toContain('onBackendResolved')

    const helper = read('electron/main/helper-assistant.ts')
    expect(helper).toContain('DESKTOP_HISTORY_LIMITS')
    expect(helper).toContain('buildModelHistory(conversationMessages, DESKTOP_HISTORY_LIMITS)')
    expect(helper).not.toContain('maxMessages: 10')
    expect(helper).not.toContain('maxChars: 5000')
    expect(read('electron/main/index.ts')).toContain('void engine.prepare()')
    expect(helper).toContain('runAnalysis')
  })

  it('uses the LocalPilot Vision Home dark design rules, has no Edit UI, and opens image previews', () => {
    const css = read('src/home.css')
    const layout = read('src/design-v2.css')
    expect(layout).toContain('supplied desktop design project')
    expect(layout).toContain('.v2-rail')
    expect(layout).toContain('.v2-scan-card')
    expect(layout).toContain('.v2-intake-grid')
    expect(layout).toContain('.v2-chat-inner')
    expect(layout).toContain('.v2-history-card')
    expect(layout).toContain('.v2-settings-grid')
    for (const token of [
      '--lp-paper: #0a0b0d',
      '--lp-paper-raised: #141519',
      '--lp-rule: #24262c',
      '--lp-orange: #ff5a14',
      '--lp-cobalt: #8c9bff',
      '--lp-ink: #f5f5f0'
    ]) {
      expect(read('../../packages/ui-tokens/src/theme.css')).toContain(token)
    }
    expect(css).toContain('LocalPilot Vision Home — dark instrument design rules for desktop')
    expect(css).toContain('.lp-intake-print')
    expect(css).toContain('.quick-popup-card')
    expect(read('src/main.tsx')).toContain("document.documentElement.dataset.theme = 'dark'")
    expect(read('src/App.tsx')).toContain('<SettingsPage')
    expect(read('src/components/HistoryView.tsx')).toContain('Search scans')
    expect(read('src/components/SettingsPage.tsx')).toContain('Local AI')
    expect(read('src/components/ControlCentre.tsx')).toContain('What do you see?')

    const bubble = read('src/components/MessageItem.tsx')
    expect(bubble).toContain('Copy')
    expect(bubble).toContain('Save note')
    expect(bubble).not.toContain('Edit answer')
    expect(bubble).toContain('Preview image:')
    expect(read('src/components/ImagePreviewDialog.tsx')).toContain('Photo preview')
    expect(read('src/components/SessionView.tsx')).toContain('ImagePreviewDialog')
    expect(read('src/components/ControlCentre.tsx')).toContain('ImagePreviewDialog')
    expect(read('electron/main/store.ts')).toContain("theme: 'dark'")
    expect(read('src/components/SettingsModal.tsx')).not.toContain('theme-picker')
    expect(read('src/components/SettingsModal.tsx')).toContain('LocalPilot Vision Home dark is used')
  })
})
