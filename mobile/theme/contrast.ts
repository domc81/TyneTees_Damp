import type { Colors } from './colors'

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** WCAG contrast ratio of two opaque #RRGGBB colours. */
export function contrast(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

export type TextPair = { name: string; fg: string; bg: string; min: number }

/** Every text / background combination the primitives draw. */
export function textPairs(c: Colors): TextPair[] {
  const pair = (name: string, fg: string, bg: string, min = 4.5) => ({ name, fg, bg, min })
  const grounds = { ground: c.ground, surface: c.surface, sunken: c.sunken }
  return [
    ...Object.entries(grounds).flatMap(([k, bg]) => [
      pair(`ink on ${k}`, c.ink, bg),
      pair(`inkMuted on ${k}`, c.inkMuted, bg),
      pair(`accentInk on ${k}`, c.accentInk, bg),
    ]),
    pair('ink on accentSoft', c.ink, c.accentSoft),
    pair('accentInk on accentSoft', c.accentInk, c.accentSoft),
    // Large text only (18 bold): see type.button
    pair('onAccent on accent', c.onAccent, c.accent, 3),
    pair('toast text', c.toast.text, c.toast.bg),
    pair('toast action', c.toast.action, c.toast.bg),
    ...Object.entries(c.tone).flatMap(([k, t]) => [
      pair(`${k} ink on soft`, t.ink, t.soft),
      pair(`${k} ink on surface`, t.ink, c.surface),
      pair(`${k} ink on ground`, t.ink, c.ground),
      pair(`${k} ink on sunken`, t.ink, c.sunken),
    ]),
  ]
}
