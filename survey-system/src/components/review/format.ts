import { clockTime, dayMonth } from '@/components/today/format'
import { londonDate } from '@/lib/london-date'

export const gbp = (amount: number) =>
  new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP' }).format(amount)

/** "at 14:05", or "on 3 June at 14:05" for an earlier day. */
export function sentWhen(at: string): string {
  const time = `at ${clockTime(new Date(at))}`
  return londonDate(at) === londonDate(new Date()) ? time : `on ${dayMonth(at)} ${time}`
}
