import type { TextStyle } from 'react-native'

/**
 * LocalPilot Vision mobile — dark instrument UI.
 *
 * Palette and type follow the LocalPilot Vision Home project: near-black
 * canvas, charcoal cards, soft light ink, lavender-blue local accents and a
 * single signal orange for capture and primary actions.
 */
export const colors = {
  // Dark instrument surfaces
  paper: '#0A0B0D',
  paperRaised: '#141519',
  paperSunken: '#101216',
  ink: '#F5F5F0',
  inkSoft: '#E4E5E1',
  inkMuted: '#A4A7AF',
  inkFaint: '#8A8E97',
  rule: '#24262C',
  ruleStrong: '#2B2E35',
  // Signal roles
  orange: '#FF5A14',
  orangePressed: '#E84A08',
  orangeWash: '#2A1810',
  orangeSoft: '#FF8A5C',
  orangeActive: '#FF7A40',
  orangeHalo: 'rgba(255, 90, 20, 0.22)',
  cobalt: '#8C9BFF',
  cobaltPressed: '#6C7CFF',
  cobaltWash: '#1A2144',
  onOrange: '#0A0B0D',
  onCobalt: '#0A0B0D',
  // Ink stage (overlays and callouts) and its text
  inkSurface: '#101216',
  inkRaised: '#1B1E25',
  inkLine: 'rgba(245, 245, 240, 0.08)',
  inkLineStrong: 'rgba(245, 245, 240, 0.18)',
  onInk: '#F5F5F0',
  onInkMuted: '#A4A7AF',
  onInkFaint: '#8A8E97',
  // Semantic aliases used by shared primitives
  canvas: '#0A0B0D',
  surface: '#141519',
  surfaceRaised: '#15171B',
  surfaceSubtle: '#1B1E25',
  surfaceHover: '#1D2027',
  surfacePressed: '#242832',
  surfaceSunken: '#101216',
  bubble: '#22242A',
  trackOff: '#3A3D45',
  toggleThumb: '#F5F5F0',
  pillText: '#C9CCD3',
  answerText: '#E4E5E1',
  border: '#24262C',
  borderStrong: '#2B2E35',
  borderSubtle: 'rgba(245, 245, 240, 0.08)',
  borderAccent: 'rgba(245, 245, 240, 0.24)',
  text: '#F5F5F0',
  textBody: '#E4E5E1',
  textMuted: '#A4A7AF',
  textDim: '#9A9EA7',
  textFaint: '#8A8E97',
  accent: '#FF5A14',
  accentHover: '#FF6B2E',
  accentMuted: '#2A1810',
  onAccent: '#0A0B0D',
  onAccentMuted: 'rgba(10, 11, 13, 0.64)',
  local: '#8C9BFF',
  localMuted: '#1A2144',
  cloud: '#9A9EA7',
  danger: '#FF8A5C',
  dangerMuted: '#2A1D17',
  warning: '#FFB489',
  info: '#8C9BFF',
  focus: '#8C9BFF',
  overlay: 'rgba(10, 11, 13, 0.6)',
  scrim: 'rgba(10, 11, 13, 0.45)',
  modalScrim: 'rgba(10, 11, 13, 0.72)'
} as const

/** Static faces bundled in assets/fonts (Android-safe, no synthetic weights). */
export const fonts = {
  display: 'BricolageGrotesque_600',
  displayMedium: 'BricolageGrotesque_500',
  displayBold: 'BricolageGrotesque_700',
  displayHeavy: 'BricolageGrotesque_800',
  body: 'InstrumentSans_400',
  bodyMedium: 'InstrumentSans_500',
  bodySemiBold: 'InstrumentSans_600',
  bodyBold: 'InstrumentSans_700',
  mono: 'monospace'
} as const

export const spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  huge: 40,
  giant: 48
} as const

export const radii = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 22,
  full: 999
} as const

export const layout = {
  screen: spacing.lg,
  gutter: spacing.lg,
  rowMinHeight: 52,
  controlMinHeight: 48,
  smallControlMinHeight: 40,
  hitSlop: 4,
  maxReadableWidth: 680
} as const

export const textStyles = {
  display: {
    fontFamily: fonts.displayBold,
    fontSize: 34,
    lineHeight: 39,
    letterSpacing: -1,
    color: colors.text
  },
  title: {
    fontFamily: fonts.displayBold,
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: -0.6,
    color: colors.text
  },
  heading: {
    fontFamily: fonts.displayBold,
    fontSize: 22,
    lineHeight: 28,
    letterSpacing: -0.3,
    color: colors.text
  },
  subheading: {
    fontFamily: fonts.displayBold,
    fontSize: 17,
    lineHeight: 22,
    letterSpacing: -0.2,
    color: colors.text
  },
  headline: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 15,
    lineHeight: 21,
    color: colors.text
  },
  body: {
    fontFamily: fonts.body,
    fontSize: 15,
    lineHeight: 22,
    color: colors.text
  },
  bodyStrong: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 15,
    lineHeight: 22,
    color: colors.text
  },
  answer: {
    fontFamily: fonts.body,
    fontSize: 15,
    lineHeight: 23,
    color: colors.answerText
  },
  callout: {
    fontFamily: fonts.body,
    fontSize: 14,
    lineHeight: 20,
    color: colors.textMuted
  },
  calloutStrong: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 14,
    lineHeight: 20,
    color: colors.text
  },
  subhead: {
    fontFamily: fonts.body,
    fontSize: 13,
    lineHeight: 19,
    color: colors.textMuted
  },
  subheadStrong: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 13,
    lineHeight: 19,
    color: colors.text
  },
  footnote: {
    fontFamily: fonts.body,
    fontSize: 12,
    lineHeight: 17,
    color: colors.textFaint
  },
  caption: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 0.4,
    color: colors.textMuted
  },
  badge: {
    fontFamily: fonts.bodyBold,
    fontSize: 10,
    lineHeight: 13,
    letterSpacing: 0.5,
    color: colors.text
  },
  button: {
    fontFamily: fonts.bodyBold,
    fontSize: 16,
    lineHeight: 20,
    color: colors.text
  },
  buttonSmall: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 13,
    lineHeight: 17,
    color: colors.text
  },
  mono: {
    fontFamily: fonts.mono,
    fontSize: 12,
    lineHeight: 17,
    color: colors.text
  },
  tabLabel: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 11,
    lineHeight: 14,
    color: colors.textMuted
  },
  brand: {
    fontFamily: fonts.bodyBold,
    fontSize: 16,
    lineHeight: 20,
    color: colors.text
  },
  pill: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 12,
    lineHeight: 16,
    color: colors.pillText
  },
  chatTitle: {
    fontFamily: fonts.bodyBold,
    fontSize: 17,
    lineHeight: 22,
    color: colors.text
  },
  cardTitle: {
    fontFamily: fonts.bodyBold,
    fontSize: 15,
    lineHeight: 20,
    color: colors.text
  },
  rowTitle: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 15,
    lineHeight: 20,
    color: colors.text
  },
  bodySmall: {
    fontFamily: fonts.body,
    fontSize: 13,
    lineHeight: 18,
    color: colors.textMuted
  },
  meta: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 11,
    lineHeight: 15,
    color: colors.textDim
  },
  statValue: {
    fontFamily: fonts.displayBold,
    fontSize: 22,
    lineHeight: 28,
    color: colors.text
  },
  action: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 13,
    lineHeight: 18,
    color: colors.textMuted
  },
  answerLarge: {
    fontFamily: fonts.displayMedium,
    fontSize: 20,
    lineHeight: 28,
    letterSpacing: -0.2,
    color: colors.text
  }
} as const satisfies Record<string, TextStyle>

export type TextVariant = keyof typeof textStyles

export const elevation = {
  floating: '0 10px 28px rgba(0, 0, 0, 0.45)',
  sheet: '0 -12px 34px rgba(0, 0, 0, 0.5)'
} as const

export const motion = {
  quick: 110,
  base: 200,
  gentle: 320
} as const

export const theme = {
  colors,
  fonts,
  spacing,
  radii,
  typography: { ...fonts },
  type: textStyles,
  layout,
  elevation,
  motion
} as const
