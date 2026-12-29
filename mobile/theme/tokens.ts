import type { TextStyle, ViewStyle } from 'react-native'
import type { Scheme } from './colors'

const tabular: TextStyle['fontVariant'] = ['tabular-nums']

// System fonts (SF / Roboto): no fontFamily on purpose
export const type = {
  display: { fontSize: 34, lineHeight: 40, fontWeight: '700', letterSpacing: -0.8 },
  title: { fontSize: 26, lineHeight: 32, fontWeight: '700', letterSpacing: -0.5 },
  heading: { fontSize: 20, lineHeight: 26, fontWeight: '600', letterSpacing: -0.2 },
  body: { fontSize: 17, lineHeight: 24, fontWeight: '400' },
  bodyStrong: { fontSize: 17, lineHeight: 24, fontWeight: '600' },
  label: { fontSize: 15, lineHeight: 20, fontWeight: '500' },
  caption: { fontSize: 13, lineHeight: 18, fontWeight: '500' },
  // 18 bold counts as large text, which white on the accent needs
  button: { fontSize: 18, lineHeight: 24, fontWeight: '700' },
  numeralDisplay: { fontSize: 48, lineHeight: 56, fontWeight: '600', letterSpacing: -1, fontVariant: tabular },
  numeral: { fontSize: 28, lineHeight: 34, fontWeight: '500', fontVariant: tabular },
  numeralSmall: { fontSize: 17, lineHeight: 24, fontWeight: '600', fontVariant: tabular },
} satisfies Record<string, TextStyle>

export type TypeVariant = keyof typeof type

export const fontScale: Record<TypeVariant, number> = {
  display: 1.3,
  title: 1.35,
  heading: 1.5,
  body: 1.8,
  bodyStrong: 1.8,
  label: 1.6,
  caption: 1.6,
  button: 1.35,
  numeralDisplay: 1.2,
  numeral: 1.3,
  numeralSmall: 1.5,
}

export const space = { xxs: 2, xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 36, xxxl: 48 }

// Proximity carries meaning: row < group < section. gutter is the screen edge.
export const gap = { row: space.sm, group: 20, section: space.xxl, gutter: 20 }

export const radius = { sm: 8, md: 12, lg: 16, card: 20, sheet: 28, pill: 999 }

export const size = {
  target: 56,
  targetSm: 48,
  key: 64,
  contentMax: 720,
  icon: { sm: 16, md: 20, lg: 24, xl: 28 },
  stroke: 2,
  progress: 6,
  handle: { width: 40, height: 5 },
  illustration: { width: 220, height: 132 },
}

// Dark mode separates by surface contrast, not shadow
export const elevation: Record<Scheme, Record<'flat' | 'raised' | 'overlay', ViewStyle>> = {
  light: {
    flat: {},
    raised: { boxShadow: '0px 1px 3px rgba(14,23,38,0.07)' },
    overlay: { boxShadow: '0px 8px 24px rgba(14,23,38,0.16)' },
  },
  dark: { flat: {}, raised: {}, overlay: {} },
}

export const motion = {
  duration: { fast: 120, base: 220, slow: 320, pulse: 900 },
  spring: { damping: 26, stiffness: 260, mass: 1 },
  pressScale: 0.98,
}
