import Link from 'next/link'
import type { TodayList } from '@/lib/today'
import { focusRing, money, plural } from './format'

export function SummaryLine({ counts }: { counts: TodayList['counts'] }) {
  const { to_send, awaiting_reply, awaiting_reply_value, to_book, surveys_today } = counts
  const items = [
    { n: to_send, href: '/enquiries', text: `${to_send} to send` },
    {
      n: awaiting_reply,
      href: '/enquiries',
      text: `${awaiting_reply} waiting for an answer (${money(Math.round(awaiting_reply_value), true)})`,
    },
    { n: to_book, href: '/enquiries', text: `${to_book} to book` },
    { n: surveys_today, href: '/calendar', text: `${surveys_today} ${plural(surveys_today, 'survey', 'surveys')} today` },
  ].filter((i) => i.n > 0)
  if (items.length === 0) return null

  return (
    <ul className="flex flex-wrap items-center gap-x-2 text-sm tabular-nums text-white/70">
      {items.map((item, i) => (
        <li key={item.text} className="flex items-center gap-2">
          {i > 0 && <span aria-hidden="true">·</span>}
          <Link href={item.href} className={`inline-flex min-h-11 items-center rounded hover:text-white hover:underline lg:min-h-8 ${focusRing}`}>
            {item.text}
          </Link>
        </li>
      ))}
    </ul>
  )
}
