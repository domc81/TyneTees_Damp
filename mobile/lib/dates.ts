// Device-local dates, formatted by hand: Hermes Intl is not complete.
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]

const two = (n: number) => String(n).padStart(2, '0')

export const dayKey = (date: Date) => `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`

export const tomorrowKey = (now = new Date()) =>
  dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1))

/** 'YYYY-MM-DD' as local midnight (new Date(string) would read it as UTC). */
export function parseDay(key: string): Date {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export const isToday = (key: string, now = new Date()) => key === dayKey(now)
export const isTomorrow = (key: string, now = new Date()) => key === tomorrowKey(now)

/** 'HH:MM:SS' -> '9:30 am' */
export function formatTime(time: string): string {
  const [h, m] = time.split(':').map(Number)
  return `${h % 12 || 12}:${two(m)} ${h < 12 ? 'am' : 'pm'}`
}

/** 'YYYY-MM-DD' -> 'Tuesday 29 December' */
export function formatDay(key: string): string {
  const d = parseDay(key)
  return `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`
}
