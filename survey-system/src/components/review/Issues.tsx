'use client'

import { useState } from 'react'
import Link from 'next/link'
import { AlertCircle } from 'lucide-react'
import { focusRing } from '@/components/today/format'
import type { ReviewIssue } from '@/lib/job-review-rules'
import { MissingList } from './MissingList'

interface IssuesProps {
  issues: ReviewIssue[]
  busy: boolean
  onFix: (kind: 'prepare' | 'update_quote' | 'rebuild_report') => void
}

function Fix({ issue, busy, onFix }: { issue: ReviewIssue } & Omit<IssuesProps, 'issues'>) {
  const action = issue.action
  if (!action) return null
  const style =
    issue.severity === 'warn'
      ? `inline-flex min-h-11 items-center rounded text-sm text-white/70 underline hover:text-white ${focusRing}`
      : `btn-secondary inline-flex min-h-11 items-center px-4 py-2 text-sm ${focusRing}`
  if (action.kind === 'link') {
    return (
      <Link href={action.href ?? '/'} className={style}>
        {action.label}
      </Link>
    )
  }
  const kind = action.kind
  return (
    <button type="button" disabled={busy} onClick={() => onFix(kind)} className={style}>
      {action.label}
    </button>
  )
}

export function Issues({ issues, ...fix }: IssuesProps) {
  const [open, setOpen] = useState(false)
  const blocking = issues.filter((i) => i.severity === 'block')
  const warnings = issues.filter((i) => i.severity === 'warn')
  if (issues.length === 0) return null
  const collapsed = warnings.length > 2 && !open

  return (
    <div className="mt-2 space-y-1">
      {blocking.map((issue) => (
        <div key={issue.id} data-testid="review-issue" className="flex flex-wrap items-center gap-x-4 gap-y-2 py-1">
          <p className="flex min-w-0 items-start gap-2 text-base text-white">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" aria-hidden="true" />
            {issue.message}
          </p>
          <Fix issue={issue} {...fix} />
        </div>
      ))}
      {collapsed ? (
        <button
          type="button"
          data-testid="review-issue"
          aria-expanded={false}
          onClick={() => setOpen(true)}
          className={`min-h-11 rounded text-sm text-white/70 underline hover:text-white ${focusRing}`}
        >
          {warnings.length} things to check before sending
        </button>
      ) : (
        warnings.map((issue) =>
          issue.groups ? (
            <MissingList key={issue.id} issue={issue} />
          ) : (
          <div key={issue.id} data-testid="review-issue" className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <p className="min-w-0 text-sm text-white/70">{issue.message}</p>
            <Fix issue={issue} {...fix} />
          </div>
          )
        )
      )}
    </div>
  )
}
