export const colors = {
  canvas: '#080808',
  surface: '#101010',
  surfaceRaised: '#161616',
  surfaceHover: '#1e1e1e',
  border: '#282828',
  borderStrong: '#424242',
  text: '#f5f5f3',
  textMuted: '#a3a3a0',
  textFaint: '#767672',
  accent: '#f5f5f3',
  accentHover: '#ffffff',
  accentMuted: '#222222',
  onAccent: '#080808',
  local: '#d9d9d5',
  localMuted: '#1f1f1f',
  cloud: '#bdbdb9',
  danger: '#f5f5f3',
  dangerMuted: '#242424',
  warning: '#e8e8e4',
  info: '#cfcfcb',
  focus: '#ffffff',
  overlay: 'rgba(0, 0, 0, 0.78)'
} as const

export const spacing = [0, 4, 8, 12, 16, 20, 24, 32, 40, 48, 64] as const
export const radii = { sm: 8, md: 12, lg: 18, pill: 999 } as const

export const typography = {
  fontSans: '"Inter", "Segoe UI", "Helvetica Neue", system-ui, -apple-system, sans-serif',
  fontMono: '"JetBrains Mono", "SFMono-Regular", Consolas, ui-monospace, monospace'
} as const
