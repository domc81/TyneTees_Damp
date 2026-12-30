import Link from 'next/link'
import { ChevronDown } from 'lucide-react'
import { focusRing, plural } from '@/components/today/format'
import type { ReviewIssue } from '@/lib/job-review-rules'

/** More places than this would push the quote off the screen, so the list starts folded. */
const OPEN_UP_TO = 3

/** A suggestion, not a blocker: the places where something is missing, side by side. */
export function MissingList({ issue }: { issue: ReviewIssue }) {
  const groups = issue.groups ?? []
  const count = groups.reduce((n, g) => n + g.items.length, 0)

  const list = (
    <>
      <dl className="mt-1 grid gap-x-10 gap-y-1 sm:grid-cols-2 xl:grid-cols-3">
        {groups.map((group, i) => (
          <div key={`${group.place}-${i}`} className="flex flex-wrap items-baseline gap-x-3">
            <dt className="break-words text-sm font-medium text-white">{group.place}</dt>
            <dd className="flex min-w-0 flex-wrap gap-x-3">
              {group.items.map((label) =>
                group.href ? (
                  <Link
                    key={label}
                    href={group.href}
                    className={`inline-flex min-h-11 items-center rounded text-sm text-white/70 underline decoration-white/30 hover:text-white ${focusRing}`}
                  >
                    {label}
                  </Link>
                ) : (
                  <span key={label} className="py-1 text-sm text-white/70">{label}</span>
                )
              )}
            </dd>
          </div>
        ))}
      </dl>
      {issue.note && <p className="mt-2 text-sm text-white/60">{issue.note}</p>}
    </>
  )

  return groups.length > OPEN_UP_TO ? (
    <details data-testid="review-issue" className="group">
      <summary className={`flex min-h-11 w-fit cursor-pointer items-center gap-2 rounded text-sm text-white/70 hover:text-white ${focusRing}`}>
        {issue.message}
        <span className="text-white/60">
          {count} {plural(count, 'thing', 'things')} in {groups.length} places
        </span>
        <ChevronDown className="h-4 w-4 group-open:rotate-180" aria-hidden="true" />
      </summary>
      {list}
    </details>
  ) : (
    <div data-testid="review-issue" className="pt-1">
      <p className="text-sm text-white/70">{issue.message}</p>
      {list}
    </div>
  )
}
