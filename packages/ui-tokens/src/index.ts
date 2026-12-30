/**
 * LocalPilot Vision — Daylights Optics design tokens.
 *
 * One visual language for phone and computer: daylight paper, black ink,
 * signal orange for capture and cobalt for understanding. Night Optics mirrors
 * the same roles for dark surfaces. The legacy `aura` key names are kept as
 * semantic roles so existing components stay on the same system.
 */
export const colors = {
  // Daylight paper and ink
  paper: '#F7F7F2',
  paperRaised: '#FFFEFA',
  paperSunken: '#ECEDE5',
  ink: '#0C0D0F',
  inkSoft: '#3D4045',
  inkMuted: '#5B5E62',
  inkFaint: '#7B7E7E',
  rule: '#D5D6CD',
  ruleStrong: '#A6A99F',

  // Signal roles
  orange: '#FF4D00',
  orangePressed: '#E34400',
  orangeWash: '#FFE8DE',
  cobalt: '#2447F5',
  cobaltPressed: '#1837D6',
  cobaltWash: '#E4E8FF',
  onOrange: '#0C0D0F',
  onCobalt: '#F7F7F2',

  // Semantic aliases (used across desktop CSS and shared components)
  canvas: '#F7F7F2',
  surface: '#FFFEFA',
  surfaceRaised: '#FFFFFF',
  surfaceHover: '#ECEDE5',
  surfaceSunken: '#ECEDE5',
  border: '#D5D6CD',
  borderStrong: '#A6A99F',
  text: '#0C0D0F',
  textMuted: '#5B5E62',
  textFaint: '#7B7E7E',
  accent: '#FF4D00',
  accentHover: '#E34400',
  accentMuted: '#FFE8DE',
  onAccent: '#0C0D0F',
  local: '#2447F5',
  localMuted: '#E4E8FF',
  cloud: '#5B5E62',
  danger: '#C5360A',
  dangerMuted: '#FCE7DF',
  warning: '#9A4200',
  info: '#2447F5',
  focus: '#2447F5',
  overlay: 'rgba(12, 13, 15, 0.46)'
} as const

export const nightColors = {
  paper: '#0C0D0F',
  paperRaised: '#15171A',
  paperSunken: '#090A0C',
  ink: '#F7F7F2',
  inkSoft: '#D4D5D0',
  inkMuted: '#A7AAA7',
  inkFaint: '#7C8083',
  rule: '#2E3238',
  ruleStrong: '#484C54',
  orange: '#FF5A14',
  orangePressed: '#FF6D30',
  orangeWash: '#3A2016',
  cobalt: '#7D93FF',
  cobaltPressed: '#98A9FF',
  cobaltWash: '#1B2350',
  onOrange: '#0C0D0F',
  onCobalt: '#0C0D0F',
  canvas: '#0C0D0F',
  surface: '#15171A',
  surfaceRaised: '#1C1F24',
  surfaceHover: '#252930',
  surfaceSunken: '#090A0C',
  border: '#2E3238',
  borderStrong: '#484C54',
  text: '#F7F7F2',
  textMuted: '#A7AAA7',
  textFaint: '#7C8083',
  accent: '#FF5A14',
  accentHover: '#FF6D30',
  accentMuted: '#3A2016',
  onAccent: '#0C0D0F',
  local: '#7D93FF',
  localMuted: '#1B2350',
  cloud: '#A7AAA7',
  danger: '#FF7A52',
  dangerMuted: '#3B1A10',
  warning: '#FFB057',
  info: '#A9B6FF',
  focus: '#FF8A5B',
  overlay: 'rgba(0, 0, 0, 0.66)'
} as const

/** LocalPilot Vision Home dark instrument palette (app + desktop default). */
export const homeColors = {
  paper: '#0A0B0D',
  paperRaised: '#141519',
  paperSunken: '#101216',
  ink: '#F5F5F0',
  inkSoft: '#E4E5E1',
  inkMuted: '#A4A7AF',
  inkFaint: '#8A8E97',
  rule: '#24262C',
  ruleStrong: '#2B2E35',
  orange: '#FF5A14',
  orangePressed: '#E84A08',
  orangeWash: '#2A1810',
  cobalt: '#8C9BFF',
  cobaltPressed: '#6C7CFF',
  cobaltWash: '#1A2144',
  onOrange: '#0A0B0D',
  onCobalt: '#0A0B0D',
  danger: '#FF8A5C',
  dangerMuted: '#2A1D17',
  warning: '#FFB489'
} as const

export const spacing = [0, 4, 8, 12, 16, 20, 24, 32, 40, 48, 64] as const
export const radii = { xs: 4, sm: 8, md: 12, lg: 16, xl: 22, pill: 999 } as const

export const typography = {
  fontDisplay:
    '"Bricolage Grotesque Variable", "Bricolage Grotesque", "Instrument Sans Variable", "Segoe UI", system-ui, sans-serif',
  fontSans:
    '"Instrument Sans Variable", "Instrument Sans", "Segoe UI", "Helvetica Neue", system-ui, sans-serif',
  fontMono: 'ui-monospace, "SFMono-Regular", "Cascadia Mono", "Roboto Mono", Menlo, Consolas, monospace'
} as const
