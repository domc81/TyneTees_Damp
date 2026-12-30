import Link from 'next/link'
import { focusRing } from '@/components/today/format'
import type { ReviewIssue } from '@/lib/job-review-rules'

const item = 'inline-flex min-h-11 items-center text-sm text-white/70'

/** A suggestion, not a blocker: one quiet row per place where things are filled in. */
export function MissingList({ issue }: { issue: ReviewIssue }) {
  return (
    <div data-testid="review-issue" className="pt-1">
      <p className="text-sm text-white/70">{issue.message}</p>
      <dl className="mt-1 xl:max-w-3xl">
        {issue.groups?.map((group, i) => (
          <div key={`${group.place}-${i}`} className="flex gap-3">
            <dt className="w-28 shrink-0 break-words py-3 text-sm font-medium text-white sm:w-36">{group.place}</dt>
            <dd className="flex min-w-0 flex-wrap gap-x-4">
              {group.items.map((label) =>
                group.href ? (
                  <Link key={label} href={group.href} className={`${item} rounded underline decoration-white/30 hover:text-white ${focusRing}`}>
                    {label}
                  </Link>
                ) : (
                  <span key={label} className={item}>{label}</span>
                )
              )}
            </dd>
          </div>
        ))}
      </dl>
      {issue.note && <p className="text-sm text-white/60">{issue.note}</p>}
    </div>
  )
}
