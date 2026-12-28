import type { TextStyle } from 'react-native'

/**
 * LocalPilot Vision mobile — Daylights Optics.
 *
 * One daylight instrument, not a dark chatbot: warm paper, black ink, signal
 * orange for capture and cobalt for understanding. Every colour, type face,
 * spacing step, radius and motion value in the phone app comes from here.
 */
export const colors = {
  // Daylight paper + ink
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
  orangeHalo: 'rgba(255, 77, 0, 0.22)',
  cobalt: '#2447F5',
  cobaltPressed: '#1837D6',
  cobaltWash: '#E4E8FF',
  onOrange: '#0C0D0F',
  onCobalt: '#F7F7F2',
  // Ink stage (the viewfinder glass) and its text
  inkSurface: '#0C0D0F',
  inkRaised: '#17191D',
  inkLine: 'rgba(247, 247, 242, 0.18)',
  inkLineStrong: 'rgba(247, 247, 242, 0.42)',
  onInk: '#F7F7F2',
  onInkMuted: 'rgba(247, 247, 242, 0.66)',
  onInkFaint: 'rgba(247, 247, 242, 0.44)',
  // Semantic aliases used by shared primitives
  canvas: '#F7F7F2',
  surface: '#FFFEFA',
  surfaceRaised: '#FFFFFF',
  surfaceHover: '#ECEDE5',
  surfacePressed: '#E3E4DB',
  surfaceSunken: '#ECEDE5',
  border: '#D5D6CD',
  borderStrong: '#A6A99F',
  borderSubtle: 'rgba(12, 13, 15, 0.12)',
  borderAccent: 'rgba(12, 13, 15, 0.34)',
  text: '#0C0D0F',
  textMuted: '#5B5E62',
  textFaint: '#7B7E7E',
  accent: '#FF4D00',
  accentHover: '#E34400',
  accentMuted: '#FFE8DE',
  onAccent: '#0C0D0F',
  onAccentMuted: 'rgba(12, 13, 15, 0.64)',
  local: '#2447F5',
  localMuted: '#E4E8FF',
  cloud: '#5B5E62',
  danger: '#C5360A',
  dangerMuted: '#FCE7DF',
  warning: '#9A4200',
  info: '#2447F5',
  focus: '#2447F5',
  overlay: 'rgba(12, 13, 15, 0.46)',
  scrim: 'rgba(12, 13, 15, 0.34)',
  modalScrim: 'rgba(12, 13, 15, 0.5)'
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
  screen: spacing.xl,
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
    fontSize: 38,
    lineHeight: 41,
    letterSpacing: -1.3,
    color: colors.text
  },
  title: {
    fontFamily: fonts.displayBold,
    fontSize: 30,
    lineHeight: 34,
    letterSpacing: -0.9,
    color: colors.text
  },
  heading: {
    fontFamily: fonts.display,
    fontSize: 22,
    lineHeight: 27,
    letterSpacing: -0.35,
    color: colors.text
  },
  subheading: {
    fontFamily: fonts.display,
    fontSize: 18,
    lineHeight: 23,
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
    fontFamily: fonts.displayMedium,
    fontSize: 21,
    lineHeight: 29,
    letterSpacing: -0.25,
    color: colors.text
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
    letterSpacing: 0.5
  },
  button: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 15,
    lineHeight: 20
  },
  buttonSmall: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 13,
    lineHeight: 17
  },
  mono: {
    fontFamily: fonts.mono,
    fontSize: 12,
    lineHeight: 17
  },
  tabLabel: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 11,
    lineHeight: 14,
    color: colors.textFaint
  }
} as const satisfies Record<string, TextStyle>

export type TextVariant = keyof typeof textStyles

export const elevation = {
  floating: '0 10px 28px rgba(12, 13, 15, 0.14)',
  sheet: '0 -12px 34px rgba(12, 13, 15, 0.18)'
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
