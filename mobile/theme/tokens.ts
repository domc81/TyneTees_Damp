import type { TextStyle, ViewStyle } from 'react-native'
import type { Colors, Scheme } from './colors'
import { face, type Weight } from './fonts'

const tabular: TextStyle['fontVariant'] = ['tabular-nums']

const text = (fontSize: number, lineHeight: number, weight: Weight, letterSpacing = 0, display = false) => ({
  fontSize,
  lineHeight,
  letterSpacing,
  ...face(weight, display),
})

const figures = (size: number, line: number, tracking = 0, display = true) => ({
  ...text(size, line, '600', tracking, display),
  fontVariant: tabular,
})

export const type = {
  numeralHero: figures(56, 60, -1.6),
  numeralDisplay: figures(40, 44, -1),
  numeral: figures(28, 32, -0.5),
  numeralSmall: figures(17, 24, 0, false),
  display: text(32, 36, '700', -0.8, true),
  title: text(24, 30, '700', -0.5),
  heading: text(20, 26, '600', -0.3),
  body: text(17, 24, '400', -0.1),
  bodyStrong: text(17, 24, '600', -0.1),
  label: text(15, 20, '500'),
  caption: text(13, 18, '500', 0.1),
  overline: { ...text(12, 16, '600', 0.8), textTransform: 'uppercase' as const },
  button: text(17, 22, '600', -0.1),
} satisfies Record<string, TextStyle>

export type TypeVariant = keyof typeof type

export const fontScale: Record<TypeVariant, number> = {
  numeralHero: 1.15,
  numeralDisplay: 1.2,
  numeral: 1.3,
  numeralSmall: 1.5,
  display: 1.3,
  title: 1.35,
  heading: 1.5,
  body: 1.8,
  bodyStrong: 1.8,
  label: 1.6,
  caption: 1.6,
  overline: 1.3,
  button: 1.35,
}

export type NumeralSize = 'hero' | 'display' | 'regular' | 'small'

/** The unit beside a numeral: smaller, on the same baseline. */
export const unitType: Record<NumeralSize, TextStyle> = {
  hero: text(24, 30, '500'),
  display: text(17, 24, '500'),
  regular: text(13, 18, '500'),
  small: text(13, 18, '500'),
}

export const space = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  huge: 40,
  giant: 56,
}

// Proximity carries meaning: row < group < section. gutter is the screen edge.
export const gap = { row: space.sm, group: space.lg, section: space.xxxl, gutter: 20 }

export const radius = { xs: 6, sm: 10, tile: 12, md: 14, lg: 16, card: 24, hero: 28, sheet: 32, pill: 999 }

export const size = {
  target: 56,
  targetSm: 48,
  key: 64,
  row: 64,
  chip: 44,
  switchRow: 72,
  traffic: 76,
  tile: 40,
  avatar: 36,
  badge: 22,
  status: 24,
  dot: 6,
  contentMax: 720,
  icon: { xs: 14, sm: 16, chevron: 18, md: 20, lg: 24, xl: 28 },
  stroke: 2,
  border: 1.5,
  hairline: 1,
  progress: 8,
  ring: { large: 120, small: 44, largeStroke: 10, smallStroke: 5 },
  keypad: { key: 72, keyMin: 56, short: 480 },
  capsule: { side: 56, icon: 22 },
  segment: 44,
  pill: 36,
  disc: 28,
  node: { size: 32, halo: 44, rail: 2 },
  dash: { width: 24, height: 4 },
  emptyTile: 96,
  emptyMark: 120,
  emptyText: 280,
  toast: 52,
  scrim: 72,
  switchTrack: { width: 52, height: 32, thumb: 28 },
  handle: { width: 36, height: 5 },
  illustration: { width: 220, height: 132 },
  meter: { bars: 24, bar: 3, height: 56, floor: 4, tray: 160 },
  viewfinder: { width: 280, height: 140, radius: 20, bracket: 28, stroke: 3, closeIn: 8 },
  shutter: { size: 76, ring: 4, disc: 60 },
}

export type Elevation = Record<'flat' | 'raised' | 'floating' | 'overlay' | 'bar' | 'primary' | 'thumb', ViewStyle>

// Light comes from above. Dark separates by surface value and a hairline edge.
// Both schemes set the same border keys: Android turns a border width that disappears into
// NaN, and a view that clips then hides everything inside it.
export const elevationFor = (scheme: Scheme, colors: Colors): Elevation => {
  const edge: ViewStyle = { borderWidth: size.hairline, borderColor: colors.hairline }
  const noEdge: ViewStyle = { borderWidth: 0, borderColor: 'transparent' }
  const inset = `inset 0px 1px 0px ${colors.topHighlight}`
  const thumb: ViewStyle = { boxShadow: '0px 1px 3px rgba(0,0,0,0.2)' }
  if (scheme === 'light') {
    return {
      flat: {},
      raised: { ...edge, boxShadow: '0px 1px 2px rgba(11,21,36,0.06)' },
      floating: { ...noEdge, boxShadow: '0px 6px 16px rgba(11,21,36,0.10), 0px 1px 3px rgba(11,21,36,0.06)' },
      overlay: { ...noEdge, boxShadow: '0px -8px 40px rgba(11,21,36,0.18)' },
      bar: {
        borderTopWidth: 0,
        borderTopColor: 'transparent',
        boxShadow: '0px -6px 16px rgba(11,21,36,0.10), 0px -1px 3px rgba(11,21,36,0.06)',
      },
      primary: { boxShadow: `${inset}, 0px 4px 12px rgba(10,114,194,0.28)` },
      thumb,
    }
  }
  return {
    flat: {},
    raised: edge,
    floating: { ...edge, boxShadow: '0px 6px 16px rgba(0,0,0,0.40)' },
    overlay: { ...edge, boxShadow: '0px -8px 40px rgba(0,0,0,0.55)' },
    bar: { borderTopWidth: size.hairline, borderTopColor: colors.hairline, boxShadow: '0px -6px 16px rgba(0,0,0,0.40)' },
    primary: { boxShadow: inset },
    thumb,
  }
}

export const motion = {
  spring: {
    press: { stiffness: 420, damping: 30, mass: 1 },
    snappy: { stiffness: 380, damping: 30, mass: 1 },
    gentle: { stiffness: 220, damping: 26, mass: 1 },
    pop: { stiffness: 260, damping: 14, mass: 1 },
  },
  duration: {
    fast: 120,
    base: 200,
    slow: 320,
    count: 600,
    ring: 700,
    swap: 180,
    enter: 280,
    stagger: 40,
    /** Between one suggestion card arriving and the next */
    deal: 60,
    bridge: 700,
    spin: 1200,
    sweep: 1200,
    shake: 40,
    flashIn: 80,
    flashOut: 160,
  },
  scale: { press: 0.97, card: 0.985, tile: 0.96, iconIn: 0.6 },
  rise: 12,
  swapShift: 8,
  shakeShift: 6,
  bump: 1.12,
}
