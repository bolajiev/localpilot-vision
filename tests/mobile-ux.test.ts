import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  CONCISE_ANSWER_INSTRUCTION,
  MOBILE_DEFAULT_QUESTIONS,
  MOBILE_HISTORY_LIMITS,
  MOBILE_MODEL_CONFIG,
  MOBILE_PRESET_LABELS,
  defaultQuestionForPreset
} from '../apps/mobile/src/lib/vision-config'

const ROOT = resolve(process.cwd(), 'apps/mobile/src')

describe('mobile everyday-user chat and inference budget', () => {
  it('keeps inference concise and fast on a phone (budget, threads, GPU with CPU fallback)', () => {
    expect(MOBILE_MODEL_CONFIG.contextSize).toBeLessThanOrEqual(2048)
    expect(MOBILE_MODEL_CONFIG.imageMaxTokens).toBeLessThanOrEqual(128)
    expect(MOBILE_MODEL_CONFIG.predictTokens).toBeLessThanOrEqual(64)
    expect(MOBILE_MODEL_CONFIG.threads).toBeGreaterThanOrEqual(4)
    expect(MOBILE_MODEL_CONFIG.timeoutMs).toBeLessThanOrEqual(300_000)
    expect(CONCISE_ANSWER_INSTRUCTION).toMatch(/short sentences/i)
    expect(CONCISE_ANSWER_INSTRUCTION).toMatch(/25 words/i)
    const vision = readFileSync(resolve(ROOT, 'services/vision.ts'), 'utf8')
    expect(vision).toContain('MOBILE_MODEL_CONFIG.imageMaxTokens')
    expect(vision).toContain('MOBILE_MODEL_CONFIG.predictTokens')
    expect(vision).toContain("device: Platform.OS === 'android' ? 'gpu' : 'cpu'")
    expect(vision).toContain('threads: MOBILE_MODEL_CONFIG.threads')
    expect(vision).toContain('threadsBatch: MOBILE_MODEL_CONFIG.threads')
    expect(vision).toContain('openclCacheDir: openclCacheDir()')
    const provider = readFileSync(resolve(process.cwd(), 'packages/ai/src/qvac/qvac-provider.ts'), 'utf8')
    expect(provider).toContain('baseModelConfig.threads')
    expect(provider).toContain('baseModelConfig.threadsBatch')
    expect(provider).toContain('baseModelConfig.openclCacheDir')
    expect(provider).toContain("device: 'cpu'")
    const hook = readFileSync(resolve(ROOT, 'hooks/useAuraMobile.ts'), 'utf8')
    expect(hook).toContain('Warm the local model')
    expect(hook).toContain('void prepareVision()')
  })

  it('sends only a tiny follow-up history and none when a new photo is attached', () => {
    expect(MOBILE_HISTORY_LIMITS.maxMessages).toBeLessThanOrEqual(2)
    expect(MOBILE_HISTORY_LIMITS.maxChars).toBeLessThanOrEqual(1200)
    const hook = readFileSync(resolve(ROOT, 'hooks/useAuraMobile.ts'), 'utf8')
    expect(hook).toMatch(/draft\.images\.length > 0\s*\?\s*\[\]\s*:\s*buildModelHistory\(conversationMessages/)
    expect(hook).toContain('MOBILE_HISTORY_LIMITS.maxMessages')
    expect(hook).toContain('MOBILE_HISTORY_LIMITS.maxChars')
    expect(hook).toContain('CONCISE_ANSWER_INSTRUCTION')
  })

  it('lets a photo be sent without typing and uses plain-language defaults', () => {
    expect(MOBILE_PRESET_LABELS).toEqual({ understand: 'Photo', read: 'Document', work: 'Screen' })
    for (const question of Object.values(MOBILE_DEFAULT_QUESTIONS)) {
      expect(question.length).toBeGreaterThan(8)
      expect(question.length).toBeLessThan(80)
    }
    expect(defaultQuestionForPreset('understand')).toMatch(/what is this/i)
    expect(defaultQuestionForPreset('read')).toMatch(/read this/i)
    expect(defaultQuestionForPreset('work')).toMatch(/screen/i)
    const hook = readFileSync(resolve(ROOT, 'hooks/useAuraMobile.ts'), 'utf8')
    expect(hook).toContain('defaultQuestionForPreset(conversation.activePreset)')
  })

  it('uses the dark Photo scanner, Chat, History and Settings layouts from the local project', () => {
    const assistant = readFileSync(resolve(ROOT, 'screens/AssistantScreen.tsx'), 'utf8')
    expect(assistant).toContain('Photo scanner')
    expect(assistant).toContain('Scan photo')
    expect(assistant).toContain('Import from library')
    expect(assistant).toContain('Recent scans')
    expect(assistant).toContain('Screen orb')
    expect(assistant).toContain('Desktop link')
    const history = readFileSync(resolve(ROOT, 'screens/HistoryScreen.tsx'), 'utf8')
    expect(history).toContain('Today')
    expect(history).toContain('Yesterday')
    expect(history).toContain('Incomplete ·')
    const settings = readFileSync(resolve(ROOT, 'screens/SettingsScreen.tsx'), 'utf8')
    expect(settings).toContain('On-device AI')
    expect(settings).toContain('Sync sessions')
    expect(settings).toContain('Clear sessions and photos')
    expect(settings).toContain('Check for updates')
    const session = readFileSync(resolve(ROOT, 'screens/SessionScreen.tsx'), 'utf8')
    expect(session).toContain('Ask about this photo')
    expect(session).toContain('New capture')
    const bubble = readFileSync(resolve(ROOT, 'components/MessageBubble.tsx'), 'utf8')
    expect(bubble).toContain('· On-device')
    expect(bubble).toContain('Copy')
    expect(bubble).toContain('Share')
    expect(bubble).not.toContain('label="Edit"')
    expect(session).toContain('onPreviewAttachment')
    expect(session).toContain('Photo preview')
    expect(session).toContain('resizeMode="contain"')
  })

  it('keeps the chat composer above the keyboard and asks camera vs library before attaching', () => {
    const session = readFileSync(resolve(ROOT, 'screens/SessionScreen.tsx'), 'utf8')
    const devices = readFileSync(resolve(ROOT, 'screens/DevicesScreen.tsx'), 'utf8')
    const keyboardHook = readFileSync(resolve(ROOT, 'hooks/useAndroidKeyboardInset.ts'), 'utf8')
    expect(keyboardHook).toContain("Number(Platform.Version) >= 35")
    expect(keyboardHook).toContain("Keyboard.addListener('keyboardDidShow'")
    expect(keyboardHook).toContain("Keyboard.addListener('keyboardDidHide'")
    expect(session).toContain('useAndroidKeyboardInset()')
    expect(session).toContain('paddingBottom: keyboardInset')
    expect(session).toContain('keyboardVerticalOffset={0}')
    expect(devices).toContain('useAndroidKeyboardInset()')
    expect(devices).toContain('paddingBottom: keyboardInset')
    expect(session).toContain('const openAddPhoto = () =>')
    expect(session).toContain('const addPhotoFrom = (source:')
    expect(session).toContain('title="Add a photo"')
    expect(session).toContain("addPhotoFrom('camera')")
    expect(session).toContain("addPhotoFrom('library')")
    const plusStart = session.indexOf('accessibilityLabel="Add a photo"')
    const plusEnd = session.indexOf('style={styles.composerPlus}', plusStart)
    expect(plusStart).toBeGreaterThan(-1)
    expect(plusEnd).toBeGreaterThan(plusStart)
    expect(session.slice(plusStart, plusEnd)).toContain('onPress={openAddPhoto}')
  })

  it('keeps technical model jargon out of the capture-first mobile screens', () => {
    const files = [
      'screens/WelcomeScreen.tsx',
      'screens/AssistantScreen.tsx',
      'screens/HistoryScreen.tsx',
      'screens/SessionScreen.tsx',
      'components/MessageBubble.tsx'
    ]
    const combined = files.map((file) => readFileSync(resolve(ROOT, file), 'utf8')).join('\n')
    expect(combined).not.toMatch(/VisionPsy2|@qvac|MOBILE_RUNTIME_LABEL|QVAC|Choose a mode|TECHNICAL/)
    expect(combined).not.toMatch(/formatDuration|durationMs|modelId/)
    const ui = readFileSync(resolve(ROOT, 'components/ui.tsx'), 'utf8')
    expect(ui).toContain('MOBILE_PRESET_LABELS[preset]')
    expect(ui).not.toContain('current.tagline')
  })
})
