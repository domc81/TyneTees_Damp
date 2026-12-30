import type { Colors } from './colors'

/** [r, g, b, a] from #RRGGBB or rgb()/rgba(). */
function channels(colour: string): number[] {
  if (colour.startsWith('#')) {
    return [...[1, 3, 5].map((i) => parseInt(colour.slice(i, i + 2), 16)), 1]
  }
  const [r, g, b, a = 1] = colour.slice(colour.indexOf('(') + 1, -1).split(',').map(Number)
  return [r, g, b, a]
}

const hex = (rgb: number[]) => `#${rgb.map((c) => Math.round(c).toString(16).padStart(2, '0')).join('')}`

/** What a translucent colour looks like once painted over an opaque one. */
export function composite(top: string, base: string): string {
  const [r, g, b, a] = channels(top)
  const under = channels(base)
  return hex([r, g, b].map((c, i) => c * a + under[i] * (1 - a)))
}

/** The same colour at a given opacity. */
export function alpha(colour: string, opacity: number): string {
  const [r, g, b] = channels(colour)
  return `rgba(${r},${g},${b},${opacity})`
}

function luminance(colour: string) {
  const [r, g, b] = channels(colour)
    .slice(0, 3)
    .map((v) => {
      const c = v / 255
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
    })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** WCAG contrast ratio. A translucent foreground is composited over the background first. */
export function contrast(fg: string, bg: string) {
  const [hi, lo] = [luminance(composite(fg, bg)), luminance(bg)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

export type TextPair = { name: string; fg: string; bg: string; min: number }

/** Every text, and every meaningful shape, against whatever it may sit on. */
export function textPairs(c: Colors): TextPair[] {
  const pair = (name: string, fg: string, bg: string, min = 4.5) => ({ name, fg, bg, min })
  const surfaces = {
    ground: c.ground,
    surface: c.surface,
    surface2: c.surface2,
    surface3: c.surface3,
    barFill: composite(c.barFill, c.ground),
  }
  const wells = { sunken: c.sunken, accentSoft: c.accentSoft }
  const all = { ...surfaces, ...wells }
  const light = c.surface3 === c.surface
  const heroes = Object.entries({ from: c.hero.from, to: c.hero.to }).flatMap(([stop, bg]) =>
    Object.entries({
      hero: bg,
      heroWell: composite(c.heroWell, bg),
      heroTile: composite(c.heroTile, bg),
    }).map(([k, on]) => [`${k} ${stop}`, on])
  )
  return [
    ...Object.entries(all).flatMap(([k, bg]) => [
      pair(`ink on ${k}`, c.ink, bg),
      pair(`inkMuted on ${k}`, c.inkMuted, bg),
      pair(`accentInk on ${k}`, c.accentInk, bg),
      ...Object.entries(c.tone).map(([t, s]) => pair(`${t} ink on ${k}`, s.ink, bg)),
    ]),
    ...Object.entries(all)
      .filter(([k]) => !(light ? ['sunken'] : ['surface3', 'accentSoft']).includes(k))
      .map(([k, bg]) => pair(`inkSubtle on ${k}`, c.inkSubtle, bg)),
    ...Object.entries(c.tone).flatMap(([k, t]) => [
      pair(`${k} ink on own soft`, t.ink, t.soft),
      pair(`ink on ${k} soft`, c.ink, t.soft),
      ...Object.entries(surfaces).map(([s, bg]) => pair(`${k} solid on ${s}`, t.solid, bg, 3)),
    ]),
    ...Object.entries(surfaces).map(([s, bg]) => pair(`accent shape on ${s}`, c.accent, bg, 3)),
    pair('onAccent on accentFill', c.onAccent, c.accentFill),
    pair('onAccent on accentPressed', c.onAccent, c.accentPressed),
    ...heroes.flatMap(([k, bg]) => [
      pair(`hero ink on ${k}`, c.hero.ink, bg),
      pair(`hero inkMuted on ${k}`, c.hero.inkMuted, bg),
    ]),
    pair('hero button label', c.heroButton.ink, c.heroButton.bg),
    pair('hero button label pressed', c.heroButton.ink, c.heroButton.pressed),
    // Icons only, over the worst case of a white photo
    pair('scrim icon', c.scrimInk, composite(c.scrim, c.scrimInk), 3),
    pair('toast text', c.toast.text, c.toast.bg),
    pair('toast action', c.toast.action, c.toast.bg),
    pair('toast alert', c.toast.alert, c.toast.bg, 3),
  ]
}
