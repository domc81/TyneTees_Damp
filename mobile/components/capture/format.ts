import { decimalSeparator } from '@/components/ui/keypad'

export { decimalSeparator }

/** A number as shown to the surveyor: device decimal mark, no trailing zeros. */
export function formatNumber(n: number): string {
  return Number.isFinite(n) ? String(Number(n.toFixed(2))).replace('.', decimalSeparator()) : ''
}
