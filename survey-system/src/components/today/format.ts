export function money(amount: number, whole = false): string {
  const pence = whole || Number.isInteger(amount) ? 0 : 2
  return `£${amount.toLocaleString('en-GB', { minimumFractionDigits: pence, maximumFractionDigits: pence })}`
}

export const plural = (n: number, one: string, many: string) => (n === 1 ? one : many)

const londonPart = (now: Date, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', ...options }).format(now)

export function greeting(now: Date): string {
  const hour = Number(londonPart(now, { hour: '2-digit', hourCycle: 'h23' }))
  return hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'
}

export const longDate = (value: Date | string) =>
  londonPart(new Date(value), { weekday: 'long', day: 'numeric', month: 'long' }).replace(',', '')

export const dayMonth = (value: string) => londonPart(new Date(value), { day: 'numeric', month: 'long' })

export const clockTime = (value: Date) => londonPart(value, { hour: '2-digit', minute: '2-digit' })

export const focusRing =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-400'
