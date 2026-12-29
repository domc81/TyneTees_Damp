// Pure editing rules for the NumberPad: the text is the source of truth until Done

export type KeypadKey = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '.' | 'del'

const MAX_WHOLE_DIGITS = 7

export function pressKey(text: string, key: KeypadKey, decimals: number): string {
  if (key === 'del') return text.slice(0, -1)
  if (key === '.') {
    if (decimals === 0 || text.includes('.')) return text
    return `${text || '0'}.`
  }
  if (text === '0') return key
  const [whole, fraction] = text.split('.')
  const full = fraction === undefined ? whole.length >= MAX_WHOLE_DIGITS : fraction.length >= decimals
  return full ? text : text + key
}

/** Empty is "not recorded" (undefined), never 0. */
export function parseKeypad(text: string): number | undefined {
  return text === '' ? undefined : Number(text)
}

export function toKeypadText(value: number | undefined, decimals: number): string {
  return value === undefined || !Number.isFinite(value) ? '' : String(Number(value.toFixed(decimals)))
}

export function rangeError(value: number | undefined, min?: number, max?: number): string | undefined {
  if (value === undefined) return
  const low = min !== undefined && value < min
  const high = max !== undefined && value > max
  if (!low && !high) return
  if (min !== undefined && max !== undefined) return `Enter a value from ${min} to ${max}`
  return low ? `Enter ${min} or more` : `Enter ${max} or less`
}
