import { ISSUE_META } from '@/components/ui'
import { dayKey, formatDay, formatTime, isToday, isTomorrow, tomorrowKey } from '@/lib/dates'
import type { JobEntry } from '@/lib/repo'
import type { Job } from '@/lib/types'
import type { IssueKey } from '@/theme'

const join = (parts: (string | null | undefined)[]) => parts.filter(Boolean).join(', ')

export const street = (job: Job) => join([job.site_address, job.site_address_line2])
export const locality = (job: Job) =>
  [join([job.site_city, job.site_county]), job.site_postcode].filter(Boolean).join(' ')
export const fullAddress = (job: Job) =>
  join([job.site_address, job.site_address_line2, job.site_city, job.site_county, job.site_postcode])

/** For reading, not for map links: keeps the postcode on one line. */
export const shownAddress = (job: Job) =>
  join([job.site_address, job.site_address_line2, job.site_city, job.site_county, job.site_postcode?.replace(/ /g, '\u00a0')])

export const displayName = (job: Job) =>
  job.client_name || job.customer?.name || fullAddress(job) || `Survey ${job.project_number ?? ''}`.trim()

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0].toUpperCase())
    .filter((_, i, all) => i === 0 || i === all.length - 1)
    .join('')

/** A cancelled or missed booking is not a booking. */
export const activeBooking = (job: Job) =>
  job.booking && !['cancelled', 'no_show'].includes(job.booking.status) ? job.booking : null

export const isDone = (job: Job) => !!job.survey_completed || activeBooking(job)?.status === 'completed'

export function dayLabel(day: string, now: Date) {
  if (isToday(day, now)) return 'Today'
  if (isTomorrow(day, now)) return 'Tomorrow'
  return formatDay(day)
}

const dayOf = (job: Job) =>
  activeBooking(job)?.booking_date ?? (isDone(job) ? (job.survey_date?.slice(0, 10) ?? '') : null)

export function whenText(job: Job, now: Date) {
  const booking = activeBooking(job)
  if (booking) return `${dayLabel(booking.booking_date, now)}, ${formatTime(booking.start_time)}`
  const day = dayOf(job)
  return day ? formatDay(day) : 'Not booked'
}

export function rowState(job: JobEntry): string | null {
  if (job.waiting) return 'Waiting to send'
  if (isDone(job)) return 'Submitted'
  return job.downloaded ? 'On this phone' : null
}

const byTime = (a: Job, b: Job) =>
  `${dayOf(a)} ${activeBooking(a)?.start_time ?? ''}`.localeCompare(
    `${dayOf(b)} ${activeBooking(b)?.start_time ?? ''}`
  )

/** The issues tagged on the job. `survey_type` is not used: the office fills it in as damp on every survey. */
export const issuesOf = (job: Job) =>
  (Object.keys(ISSUE_META) as IssueKey[]).filter((key) => job.survey_tags?.includes(key))

export const greeting = (now: Date) =>
  now.getHours() < 12 ? 'Good morning,' : now.getHours() < 18 ? 'Good afternoon,' : 'Good evening,'

/** '9:30' and 'am', for showing the two at different sizes. */
export const clock = (time: string) => {
  const [value, unit] = formatTime(time).split(' ')
  return { value, unit }
}

/** How far off today's booking is. Null once it can no longer be said truthfully. */
export function relativeTime(booking: { start_time: string; end_time: string | null }, now: Date): string | null {
  const at = (time: string) => {
    const [h, m] = time.split(':').map(Number)
    return new Date(now.getFullYear(), now.getMonth(), now.getDate(), h, m).getTime()
  }
  const wait = Math.ceil((at(booking.start_time) - now.getTime()) / 60000)
  if (wait > 0) {
    const hours = Math.floor(wait / 60)
    const minutes = wait % 60
    if (!hours) return `in ${minutes} min`
    return minutes ? `in ${hours} h ${minutes} min` : `in ${hours} h`
  }
  // With no end time, only the starting minute is certain
  const end = booking.end_time ? at(booking.end_time) : at(booking.start_time) + 60000
  return now.getTime() < end ? 'now' : null
}

/** The two lines of a job card's left column: a time for today, otherwise the date. */
export function columnWhen(job: Job, now: Date): { top: string | null; bottom: string } {
  const booking = activeBooking(job)
  const day = dayOf(job)
  if (!day) return { top: null, bottom: 'Not booked' }
  if (booking && isToday(day, now)) {
    const { value, unit } = clock(booking.start_time)
    return { top: value, bottom: unit }
  }
  const [weekday, date, month] = formatDay(day).split(' ')
  const thisMonth = day.slice(0, 7) === dayKey(now).slice(0, 7)
  return {
    top: `${weekday.slice(0, 3)} ${date}`,
    bottom: booking && thisMonth ? formatTime(booking.start_time) : month.slice(0, 3),
  }
}

export function todayView(jobs: JobEntry[], now: Date) {
  const booked = jobs.filter(activeBooking).sort(byTime)
  const on = (day: string) => booked.filter((j) => activeBooking(j)!.booking_date === day)
  const today = dayKey(now)
  const todays = on(today)
  const [hero, ...later] = todays.filter((j) => !isDone(j))
  return {
    hero: hero as JobEntry | undefined,
    later,
    completed: todays.filter(isDone),
    tomorrow: on(tomorrowKey(now)),
    nextDay: booked.map((j) => activeBooking(j)!.booking_date).find((d) => d > today),
    emptyToday: !todays.length,
  }
}

export function surveySections(jobs: JobEntry[], now: Date) {
  const today = dayKey(now)
  const sorted = [...jobs].sort(byTime)
  const pick = (test: (day: string | null) => boolean) => sorted.filter((j) => test(dayOf(j)))
  return [
    { title: 'Coming up', data: pick((d) => d !== null && d > today) },
    { title: 'Today', data: pick((d) => d === today) },
    { title: 'Not booked', data: pick((d) => d === null) },
    { title: 'Earlier', data: pick((d) => d !== null && d < today).reverse() },
  ].filter((s) => s.data.length)
}

const squash = (s: string) => s.toLowerCase().replace(/\s+/g, '')

export function matches(job: Job, query: string) {
  const q = query.trim().toLowerCase()
  if (!q) return true
  const text = [displayName(job), job.customer?.name, fullAddress(job), job.project_number].join(' ')
  return text.toLowerCase().includes(q) || squash(job.site_postcode ?? '').includes(squash(q))
}
