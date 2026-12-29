// Pure editing rules for the NumberPad: the text is the source of truth until Done

export type KeypadKey = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '.' | 'del' | '±'

const MAX_WHOLE_DIGITS = 7

/** The device's decimal mark. Keypad text itself always uses '.'. */
export function decimalSeparator(): string {
  try {
    const part = new Intl.NumberFormat().formatToParts(1.1).find((p) => p.type === 'decimal')
    if (part) return part.value
  } catch {
    // Older Hermes on iOS has no formatToParts
  }
  return (1.1).toLocaleString().charAt(1) || '.'
}

export function pressKey(text: string, key: KeypadKey, decimals: number): string {
  const negative = text.startsWith('-')
  const digits = negative ? text.slice(1) : text
  if (key === '±') return negative ? digits : `-${digits}`
  if (negative && key !== 'del') return `-${pressKey(digits, key, decimals)}`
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
  const value = Number(text.replace(',', '.'))
  // `|| 0` turns -0 into 0
  return text === '' || text === '-' || Number.isNaN(value) ? undefined : value || 0
}

export function toKeypadText(value: number | undefined, decimals: number): string {
  return value === undefined || !Number.isFinite(value) ? '' : String(Number(value.toFixed(decimals)))
}

export function rangeError(value: number | undefined, min?: number, max?: number): string | undefined {
  if (value === undefined) return
  const low = min !== undefined && value < min
  const high = max !== undefined && value > max
  if (!low && !high) return
  const show = (n?: number) => String(n).replace('.', decimalSeparator())
  if (min !== undefined && max !== undefined) return `Enter a value from ${show(min)} to ${show(max)}`
  return low ? `Enter ${show(min)} or more` : `Enter ${show(max)} or less`
}
