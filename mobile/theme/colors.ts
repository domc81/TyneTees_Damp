export type Scheme = 'light' | 'dark'

export type ToneSwatch = { solid: string; soft: string; ink: string }

export type IssueKey = 'damp' | 'condensation' | 'timber_decay' | 'woodworm'
export type UrgencyKey = 'red' | 'amber' | 'green'
export type Tone = IssueKey | UrgencyKey

export type Colors = {
  ground: string
  surface: string
  sunken: string
  ink: string
  inkMuted: string
  separator: string
  accent: string
  accentPressed: string
  accentInk: string
  accentSoft: string
  onAccent: string
  backdrop: string
  // Inverted snackbar
  toast: { bg: string; text: string; action: string; alert: string }
  tone: Record<Tone, ToneSwatch>
}

export const palette: Record<Scheme, Colors> = {
  light: {
    ground: '#F3F5F8',
    surface: '#FFFFFF',
    sunken: '#E8ECF1',
    ink: '#0E1726',
    inkMuted: '#566275',
    separator: 'rgba(14,23,38,0.10)',
    accent: '#0C8CE9',
    accentPressed: '#0A78C8',
    accentInk: '#0769B3',
    accentSoft: '#E3F1FD',
    onAccent: '#FFFFFF',
    backdrop: 'rgba(8,12,20,0.45)',
    toast: { bg: '#0E1726', text: '#F2F5F9', action: '#62B8F8', alert: '#FF9E9B' },
    tone: {
      // Damp leans indigo so it never reads as the brand accent
      damp: { solid: '#3F55C9', soft: '#E9ECFB', ink: '#2C3E9E' },
      condensation: { solid: '#8B46C9', soft: '#F2E9FB', ink: '#6B2FA3' },
      timber_decay: { solid: '#C97A06', soft: '#FDF0D8', ink: '#855000' },
      woodworm: { solid: '#D13B3B', soft: '#FCE8E8', ink: '#A82424' },
      red: { solid: '#D13B3B', soft: '#FCE8E8', ink: '#A82424' },
      amber: { solid: '#C97A06', soft: '#FDF0D8', ink: '#855000' },
      green: { solid: '#178A4C', soft: '#E2F4E9', ink: '#0F6636' },
    },
  },
  dark: {
    ground: '#0B0F15',
    surface: '#151B24',
    sunken: '#1F2732',
    ink: '#F2F5F9',
    inkMuted: '#9AA6B8',
    separator: 'rgba(255,255,255,0.10)',
    accent: '#0C8CE9',
    accentPressed: '#0A78C8',
    accentInk: '#62B8F8',
    accentSoft: '#10304A',
    onAccent: '#FFFFFF',
    backdrop: 'rgba(0,0,0,0.60)',
    toast: { bg: '#F2F5F9', text: '#0E1726', action: '#0769B3', alert: '#A82424' },
    tone: {
      damp: { solid: '#7083F0', soft: '#1D2450', ink: '#AFBBFF' },
      condensation: { solid: '#A971E3', soft: '#2C1E40', ink: '#CFA8F5' },
      timber_decay: { solid: '#E59A2B', soft: '#36270E', ink: '#F5C36B' },
      woodworm: { solid: '#EF6461', soft: '#3B1A1C', ink: '#FF9E9B' },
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
