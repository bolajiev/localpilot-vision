export const colors = {
  canvas: '#0d1218',
  surface: '#141b23',
  surfaceRaised: '#1a2430',
  surfaceHover: '#202c3a',
  border: '#283647',
  borderStrong: '#3a4c61',
  text: '#e9eef4',
  textMuted: '#96a6b8',
  textFaint: '#738497',
  accent: '#e4b363',
  accentHover: '#efc27b',
  accentMuted: '#3a3020',
  onAccent: '#21190b',
  local: '#7fc8a9',
  localMuted: '#183329',
  cloud: '#9db4cc',
  danger: '#ef8a82',
  dangerMuted: '#3a1f1e',
  warning: '#e7b25f',
  info: '#87b6e8',
  focus: '#f0c987',
  overlay: 'rgba(5, 8, 12, 0.72)'
} as const

export const spacing = [0, 4, 8, 12, 16, 20, 24, 32, 40, 48, 64] as const
export const radii = { sm: 8, md: 12, lg: 18, pill: 999 } as const

export const typography = {
  fontSans: '"Inter", "Segoe UI", "Helvetica Neue", system-ui, -apple-system, sans-serif',
  fontMono: '"JetBrains Mono", "SFMono-Regular", Consolas, ui-monospace, monospace'
} as const
