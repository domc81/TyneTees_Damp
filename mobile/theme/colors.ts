export type Scheme = 'light' | 'dark'

export type ToneSwatch = { solid: string; soft: string; ink: string }

export type IssueKey = 'damp' | 'condensation' | 'timber_decay' | 'woodworm'
export type UrgencyKey = 'red' | 'amber' | 'green'
export type Tone = IssueKey | UrgencyKey

export type Colors = {
  ground: string
  surface: string
  surface2: string
  surface3: string
  sunken: string
  ink: string
  inkMuted: string
  /** Captions, placeholders, units. Not on light `sunken`, dark `surface3` or dark `accentSoft`: use inkMuted there. */
  inkSubtle: string
  separator: string
  hairline: string
  border: string
  borderStrong: string
  /** Empty digits, sheet handle, steps still to do */
  faint: string
  /** Unfilled steps and the timeline rail */
  track: string
  /** The highlight that sweeps across a loading block */
  sheen: string
  /** Gradient base for the fade behind captions on photos */
  shade: string
  chevron: string
  /** Brand blue, for shapes only: white text on it is too faint. */
  accent: string
  accentFill: string
  accentPressed: string
  accentInk: string
  accentSoft: string
  onAccent: string
  backdrop: string
  barFill: string
  /** Discs and pills over photos and the camera */
  scrim: string
  scrimInk: string
  /** Dims the camera picture outside the viewfinder */
  viewfinderShade: string
  /** Behind the camera picture */
  camera: string
  focusRing: string
  topHighlight: string
  pressWash: string
  hero: { from: string; to: string; ink: string; inkMuted: string }
  heroWell: string
  heroTile: string
  heroTrack: string
  heroButton: { bg: string; pressed: string; ink: string }
  plan: { dot: string; floor: string; wall: string; open: string; ghost: string }
  // Inverted snackbar
  toast: { bg: string; text: string; action: string; alert: string }
  tone: Record<Tone, ToneSwatch>
}

const neutral = {
  n0: '#FFFFFF',
  n25: '#F7F9FC',
  n50: '#F2F5F9',
  n100: '#E9EEF4',
  n200: '#D9E0E9',
  n300: '#BFC9D6',
  n400: '#96A3B5',
  n500: '#5F6E83',
  n600: '#4A586C',
  n700: '#364356',
  n800: '#232D3A',
  n850: '#1A222D',
  n900: '#121821',
  n950: '#0A0E14',
} as const

const heroInks = { ink: neutral.n0, inkMuted: '#A9C4DE' }

const shared = {
  accent: '#0C8CE9',
  accentFill: '#0A72C2',
  accentPressed: '#085FA3',
  onAccent: neutral.n0,
  scrim: 'rgba(8,14,24,0.55)',
  scrimInk: neutral.n0,
  viewfinderShade: 'rgba(0,0,0,0.45)',
  camera: '#000000',
  shade: '#000000',
  focusRing: 'rgba(12,140,233,0.16)',
  topHighlight: 'rgba(255,255,255,0.18)',
  heroWell: 'rgba(255,255,255,0.08)',
  heroTile: 'rgba(255,255,255,0.12)',
  heroTrack: 'rgba(255,255,255,0.14)',
  heroButton: { bg: neutral.n0, pressed: '#E5F2FD', ink: '#0A2A4A' },
}

export const palette: Record<Scheme, Colors> = {
  light: {
    ...shared,
    ground: neutral.n50,
    surface: neutral.n0,
    surface2: neutral.n0,
    surface3: neutral.n0,
    sunken: neutral.n100,
    ink: '#0B1524',
    inkMuted: neutral.n600,
    inkSubtle: neutral.n500,
    separator: 'rgba(11,21,36,0.08)',
    hairline: 'rgba(11,21,36,0.06)',
    border: neutral.n200,
    borderStrong: neutral.n300,
    faint: neutral.n300,
    track: neutral.n200,
    sheen: 'rgba(255,255,255,0.3)',
    chevron: neutral.n400,
    accentInk: '#0766AE',
    accentSoft: '#E5F2FD',
    backdrop: 'rgba(8,14,24,0.48)',
    barFill: 'rgba(255,255,255,0.96)',
    pressWash: 'rgba(11,21,36,0.04)',
    hero: { from: '#0A2A4A', to: '#0E3A63', ...heroInks },
    plan: { dot: neutral.n200, floor: neutral.n0, wall: '#0B1524', open: neutral.n400, ghost: neutral.n300 },
    toast: { bg: '#0B1524', text: neutral.n50, action: '#6CBDFA', alert: '#FF9E9B' },
    tone: {
      damp: { solid: '#3D5BD9', soft: '#E8EDFD', ink: '#2A3FA8' },
      condensation: { solid: '#0E8F9B', soft: '#DDF4F5', ink: '#0A6670' },
      timber_decay: { solid: '#9A5B2E', soft: '#F6EADF', ink: '#74401B' },
      woodworm: { solid: '#B0368C', soft: '#FAE6F3', ink: '#862468' },
      red: { solid: '#D13B3B', soft: '#FCE8E8', ink: '#A82424' },
      amber: { solid: '#C97A06', soft: '#FDF0D8', ink: '#855000' },
      green: { solid: '#178A4C', soft: '#E2F4E9', ink: '#0F6636' },
    },
  },
  dark: {
    ...shared,
    ground: neutral.n950,
    surface: neutral.n900,
    surface2: neutral.n850,
    surface3: neutral.n800,
    sunken: '#070A0F',
    ink: '#EEF2F7',
    inkMuted: '#A3AFBF',
    inkSubtle: '#8492A6',
    separator: 'rgba(255,255,255,0.08)',
    hairline: 'rgba(255,255,255,0.07)',
    border: 'rgba(255,255,255,0.07)',
    borderStrong: neutral.n700,
    faint: neutral.n700,
    track: neutral.n700,
    sheen: 'rgba(255,255,255,0.06)',
    chevron: neutral.n400,
    accentInk: '#6CBDFA',
    accentSoft: '#0F2E47',
    backdrop: 'rgba(0,0,0,0.64)',
    barFill: 'rgba(26,34,45,0.96)',
    pressWash: 'rgba(0,0,0,0.16)',
    hero: { from: '#0F3355', to: '#0A2540', ...heroInks },
    plan: { dot: neutral.n800, floor: neutral.n850, wall: neutral.n100, open: neutral.n400, ghost: neutral.n700 },
    toast: { bg: '#EEF2F7', text: '#0B1524', action: '#0766AE', alert: '#A82424' },
    tone: {
      damp: { solid: '#7C93FF', soft: '#1A2350', ink: '#B4C0FF' },
      condensation: { solid: '#3CC2CD', soft: '#0D3236', ink: '#8ADFE6' },
      timber_decay: { solid: '#D09263', soft: '#35241A', ink: '#EBBF9C' },
      woodworm: { solid: '#E571C0', soft: '#3A1730', ink: '#F5A9DC' },
      red: { solid: '#EF6461', soft: '#3B1A1C', ink: '#FF9E9B' },
      amber: { solid: '#E59A2B', soft: '#36270E', ink: '#F5C36B' },
      green: { solid: '#34B26F', soft: '#10301F', ink: '#78D9A4' },
    },
  },
}

/** Drawing inks for photo mark-up; stored with the strokes, so the same in both themes. */
export const markupInk = [
  { name: 'Red', value: '#FF3B30' },
  { name: 'Yellow', value: '#FFD60A' },
  { name: 'White', value: '#FFFFFF' },
] as const
