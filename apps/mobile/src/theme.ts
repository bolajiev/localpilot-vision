import type { TextStyle } from 'react-native'
import { colors as baseColors, radii as baseRadii, typography } from '@aura/ui-tokens'

/**
 * AURA mobile design tokens — a deliberate monochrome system.
 * Everything visual in the mobile app comes from this single entry point:
 * colors, spacing, radius, typography, layout and motion.
 */
export const colors = {
  ...baseColors,
  // Extended monochrome surfaces
  surfacePressed: '#232323',
  surfaceSunken: '#0b0b0b',
  // Subtle borders (avoid outlining every container)
  borderSubtle: 'rgba(245, 245, 243, 0.10)',
  borderAccent: 'rgba(245, 245, 243, 0.32)',
  // Overlays
  scrim: 'rgba(0, 0, 0, 0.62)',
  modalScrim: 'rgba(0, 0, 0, 0.80)',
  // Text on accent (monochrome inverse)
  onAccentMuted: 'rgba(8, 8, 8, 0.62)'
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
  ...baseRadii,
  xs: 6,
  sm: 8,
  md: 12,
  lg: 18,
  xl: 22,
  full: 999
} as const

export const layout = {
  screen: spacing.lg,
  gutter: spacing.lg,
  rowMinHeight: 52,
  controlMinHeight: 46,
  smallControlMinHeight: 40,
  hitSlop: 4,
  maxReadableWidth: 680
} as const

export const textStyles = {
  display: {
    fontSize: 34,
    lineHeight: 39,
    fontWeight: '700',
    letterSpacing: -0.9,
    color: colors.text
  },
  title: {
    fontSize: 28,
    lineHeight: 34,
    fontWeight: '700',
    letterSpacing: -0.6,
    color: colors.text
  },
  heading: {
    fontSize: 21,
    lineHeight: 27,
    fontWeight: '700',
    letterSpacing: -0.3,
    color: colors.text
  },
  subheading: {
    fontSize: 17,
    lineHeight: 23,
    fontWeight: '600',
    letterSpacing: -0.15,
    color: colors.text
  },
  headline: {
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '600',
    color: colors.text
  },
  body: {
    fontSize: 15,
    lineHeight: 23,
    fontWeight: '400',
    color: colors.text
  },
  bodyStrong: {
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '600',
    color: colors.text
  },
  answer: {
    fontSize: 19,
    lineHeight: 28,
    fontWeight: '500',
    letterSpacing: -0.1,
    color: colors.text
  },
  callout: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '400',
    color: colors.textMuted
  },
  calloutStrong: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '600',
    color: colors.text
  },
  subhead: {
    fontSize: 13,
    lineHeight: 19,
    fontWeight: '400',
    color: colors.textMuted
  },
  subheadStrong: {
    fontSize: 13,
    lineHeight: 19,
    fontWeight: '600',
    color: colors.text
  },
  footnote: {
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '400',
    color: colors.textFaint
  },
  caption: {
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '700',
    letterSpacing: 0.8,
    color: colors.textFaint
  },
  badge: {
    fontSize: 10,
    lineHeight: 13,
    fontWeight: '700',
    letterSpacing: 0.5
  },
  button: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '600'
  },
  buttonSmall: {
    fontSize: 13,
    lineHeight: 17,
    fontWeight: '600'
  },
  mono: {
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '400',
    fontFamily: typography.fontMono
  },
  tabLabel: {
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '600',
    color: colors.textFaint
  }
} as const satisfies Record<string, TextStyle>

export type TextVariant = keyof typeof textStyles

export const elevation = {
  floating: '0 8px 24px rgba(0, 0, 0, 0.42)',
  sheet: '0 -10px 32px rgba(0, 0, 0, 0.45)'
} as const

export const motion = {
  quick: 110,
  base: 200,
  gentle: 280
} as const

export const theme = {
  colors,
  spacing,
  radii,
  typography,
  type: textStyles,
  layout,
  elevation,
  motion
} as const
