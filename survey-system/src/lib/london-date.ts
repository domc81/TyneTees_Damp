// Europe/London calendar arithmetic. Dates are "YYYY-MM-DD" strings. No I/O.

const ZONE = 'Europe/London'
const DAY_MS = 86_400_000

const PARTS = new Intl.DateTimeFormat('en-GB', {
  timeZone: ZONE,
  year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', second: '2-digit',
  hourCycle: 'h23',
})

function londonParts(instant: Date) {
  const p: Record<string, string> = {}
  for (const part of PARTS.formatToParts(instant)) p[part.type] = part.value
  return p
}

export function londonDate(instant: Date | string): string {
  const p = londonParts(new Date(instant))
  return `${p.year}-${p.month}-${p.day}`
}

/** "HH:MM:SS" wall-clock time in London. */
export function londonTime(instant: Date | string): string {
  const p = londonParts(new Date(instant))
  return `${p.hour}:${p.minute}:${p.second}`
}

export function addDays(date: string, days: number): string {
  return new Date(Date.parse(`${date}T12:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10)
}

export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / DAY_MS)
}

/** 0 = Sunday. */
export function weekday(date: string): number {
  return new Date(`${date}T12:00:00Z`).getUTCDay()
}

/** The instant at which London clocks read the given date and time. */
export function londonInstant(date: string, time: string): Date {
  const wall = Date.parse(`${date}T${time.length === 5 ? `${time}:00` : time}Z`)
  const offset = (at: number) =>
    Date.parse(`${londonDate(new Date(at))}T${londonTime(new Date(at))}Z`) - at
  const first = wall - offset(wall)
  return new Date(wall - offset(first))
}

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]

/** "today", "tomorrow", "yesterday", "Friday", "3 June" or "3 June 2025". */
export function dayLabel(date: string, today: string): string {
  const diff = daysBetween(today, date)
  if (diff === 0) return 'today'
  if (diff === 1) return 'tomorrow'
  if (diff === -1) return 'yesterday'
  if (Math.abs(diff) <= 6) return WEEKDAYS[weekday(date)]
  const [y, m, d] = date.split('-').map(Number)
  const year = date.slice(0, 4) === today.slice(0, 4) ? '' : ` ${y}`
  return `${d} ${MONTHS[m - 1]}${year}`
}

/** dayLabel with "on" where English needs it: "on Friday", but "today". */
export function onDay(date: string, today: string): string {
  const label = dayLabel(date, today)
  return ['today', 'tomorrow', 'yesterday'].includes(label) ? label : `on ${label}`
}
