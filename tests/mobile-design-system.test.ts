import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = resolve(process.cwd(), 'apps/mobile')

function walk(dir: string, files: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry)
    if (statSync(full).isDirectory()) {
      if (entry === 'node_modules' || entry === 'android' || entry === 'ios' || entry === 'qvac') continue
      walk(full, files)
    } else if (/\.(ts|tsx)$/.test(entry)) {
      files.push(full)
    }
  }
  return files
}

const sourceFiles = [...walk(join(ROOT, 'src')), join(ROOT, 'App.tsx')].filter((file) => !file.endsWith('env.d.ts'))
const themeFile = join(ROOT, 'src/theme.ts')
const nonTheme = sourceFiles.filter((file) => file !== themeFile)
const rel = (file: string) => relative(ROOT, file)

function occurrences(pattern: RegExp, files = nonTheme): string[] {
  const hits: string[] = []
  for (const file of files) {
    const lines = readFileSync(file, 'utf8').split('\n')
    lines.forEach((line, index) => {
      if (pattern.test(line)) hits.push(`${rel(file)}:${index + 1}: ${line.trim()}`)
    })
  }
  return hits
}

describe('mobile design system invariants', () => {
  it('keeps one token entry point with color, spacing, radius, typography, layout and motion scales', () => {
    const theme = readFileSync(themeFile, 'utf8')
    for (const token of ['export const colors', 'export const spacing', 'export const radii', 'export const textStyles', 'export const layout', 'export const elevation', 'export const motion']) {
      expect(theme).toContain(token)
    }
    expect(theme).toMatch(/surfaceSubtle|surfacePressed/)
    expect(theme).toMatch(/caption:/)
    expect(theme).toMatch(/tabLabel:/)
  })

  it('uses the LocalPilot Vision Home dark instrument palette', () => {
    const theme = readFileSync(themeFile, 'utf8')
    expect(theme).toContain("paper: '#0A0B0D'")
    expect(theme).toContain("paperRaised: '#141519'")
    expect(theme).toContain("rule: '#24262C'")
    expect(theme).toContain("ruleStrong: '#2B2E35'")
    expect(theme).toContain("orange: '#FF5A14'")
    expect(theme).toContain("cobalt: '#8C9BFF'")
    expect(theme).toContain("text: '#F5F5F0'")
    expect(theme).toContain("trackOff: '#3A3D45'")
    expect(theme).toContain("orangeActive: '#FF7A40'")
  })

  it('has no hardcoded hex colors outside the theme', () => {
    expect(occurrences(/#[0-9a-fA-F]{3,8}\b/)).toEqual([])
  })

  it('uses the typography ramp instead of raw font sizes outside the theme and shared primitives', () => {
    const hits = occurrences(/fontSize:\s*\d/).filter(
      (hit) => !hit.startsWith('src/components/ui.tsx') && !hit.startsWith('src/components/MessageBubble.tsx') && !hit.startsWith('src/screens/ConversationScreen.tsx')
    )
    expect(hits).toEqual([])
    // TextInput styles may reference token values, never literal numbers.
    expect(occurrences(/fontSize:\s*\d/, nonTheme)).toEqual([])
  })

  it('centralizes modal sheets in the shared BottomSheet primitive', () => {
    const outsideUi = occurrences(/<Modal\b/).filter((hit) => !hit.startsWith('src/components/ui.tsx'))
    expect(outsideUi).toEqual([])
    const ui = readFileSync(join(ROOT, 'src/components/ui.tsx'), 'utf8')
    expect(ui).toContain('export function BottomSheet')
    expect(ui.match(/<Modal\b/g)?.length).toBe(1)
  })

  it('avoids legacy touchables, legacy shadows, gradients and raw <Text> outside the text primitive', () => {
    expect(occurrences(/TouchableOpacity|TouchableHighlight|TouchableWithoutFeedback/)).toEqual([])
    expect(occurrences(/shadow(Color|Offset|Opacity|Radius)|(^|\s)elevation:/)).toEqual([])
    expect(occurrences(/LinearGradient|experimental_backgroundImage/)).toEqual([])
    const rawText = occurrences(/<Text[\s>]/).filter((hit) => !hit.startsWith('src/components/ui.tsx'))
    expect(rawText).toEqual([])
  })

  it('uses Ionicons instead of text glyph or emoji iconography', () => {
    expect(occurrences(/[›‹×✓]/)).toEqual([])
    expect(occurrences(/[\u{1F300}-\u{1FAFF}]/u)).toEqual([])
    expect(occurrences(/@expo\/vector-icons\/Ionicons/).length).toBeGreaterThan(0)
  })

  it('wraps the app in the safe-area provider and uses a shared icon + label tab bar', () => {
    const app = readFileSync(join(ROOT, 'App.tsx'), 'utf8')
    expect(app).toContain('SafeAreaProvider')
    expect(app).toContain('BottomTabs')
    expect(app).not.toContain("from 'react-native'\nimport { useAuraMobile")
    const tabs = readFileSync(join(ROOT, 'src/components/bottom-tabs.tsx'), 'utf8')
    expect(tabs).toContain('useSafeAreaInsets')
    expect(tabs).toContain('accessibilityRole="tab"')
    expect(tabs).toContain('accessibilityState={{ selected }}')
  })

  it('routes safe-area reads through an optional native adapter so OTA bundles run on older binaries', () => {
    const directImports = occurrences(/from ['"]react-native-safe-area-context['"]/).filter(
      (hit) => !hit.startsWith('src/components/safe-area-native.ts')
    )
    expect(directImports).toEqual([])
    expect(occurrences(/require\(['"]react-native-safe-area-context['"]\)/)).toEqual([])
    const adapter = readFileSync(join(ROOT, 'src/components/safe-area.tsx'), 'utf8')
    expect(adapter).toContain("TurboModuleRegistry.get('RNCSafeAreaContext')")
    expect(adapter).toContain("require('./safe-area-native')")
    expect(adapter).toContain('FallbackInsetsContext')
  })

  it('verifies shared interactive primitives expose pressed, disabled/loading and accessibility contracts', () => {
    const ui = readFileSync(join(ROOT, 'src/components/ui.tsx'), 'utf8')
    expect(ui).toMatch(/export function AppButton[\s\S]*accessibilityRole="button"[\s\S]*accessibilityState=\{\{ disabled: inactive, busy: loading \}\}/)
    expect(ui).toMatch(/export function IconButton[\s\S]*accessibilityLabel=\{accessibilityLabel\}/)
    expect(ui).toMatch(/export function BottomSheet[\s\S]*accessibilityViewIsModal/)
    expect(ui).toContain('boxShadow: elevation.floating')
    expect(ui).toMatch(/function ToastView[\s\S]*Animated\.parallel\(\[/)
    expect(ui).toMatch(/export function ToastStack[\s\S]*useSafeAreaInsets\(\)/)
  })
})
