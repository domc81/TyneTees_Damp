// The job page from data alone, so it can be rendered and checked without a server.

import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { focusRing } from '@/components/today/format'
import {
  buildRail,
  detailsHref,
  jobActions,
  jobHeadline,
  jobSentence,
  telHref,
  type JobAction,
  type JobPageData,
} from '@/lib/job-page-rules'
import { quietLink } from './Fold'
import { JobSections } from './JobSections'
import { StageRail } from './StageRail'

type ServerAction = Exclude<JobAction, { kind: 'link' | 'call' }>

interface ActionProps {
  action: JobAction
  primary?: boolean
  busy: boolean
  onAction: (action: ServerAction) => void
}

function ActionControl({ action, primary, busy, onAction }: ActionProps) {
  const props = {
    'data-testid': primary ? 'job-primary' : undefined,
    className: primary
      ? `btn-primary inline-flex min-h-12 w-full items-center justify-center px-8 sm:w-auto ${focusRing}`
      : quietLink,
  }
  if (action.kind === 'link') return <Link href={action.href} {...props}>{action.label}</Link>
  if (action.kind === 'call') return <a href={action.href} {...props}>{action.label}</a>
  return (
    <button type="button" disabled={busy} onClick={() => onAction(action)} {...props}>
      {action.label}
    </button>
  )
}

interface JobViewProps {
  data: JobPageData
  now: Date
  busy: boolean
  onAction: (action: ServerAction) => void
}

export function JobView({ data, now, busy, onAction }: JobViewProps) {
  const { job } = data
  const headline = jobHeadline(data)
  const { primary, secondary } = jobActions(data)

  return (
    <div className="mx-auto max-w-4xl pb-8">
      <Link href="/" className={`inline-flex min-h-11 items-center gap-2 rounded text-sm text-white/70 hover:text-white ${focusRing}`}>
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Today
      </Link>

      <header className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <div className="min-w-0">
          <h1 className="break-words text-2xl font-semibold tracking-tight text-white">{job.customer || 'Customer'}</h1>
          <p className="mt-1 text-sm text-white/60">{[job.address, job.job_number].filter(Boolean).join(' · ')}</p>
          <div className="flex flex-wrap gap-x-5">
            {job.phone && <a href={telHref(job.phone)} className={quietLink}>Call</a>}
            {job.email && <a href={`mailto:${job.email}`} className={quietLink}>Email</a>}
            <Link href={detailsHref(job.enquiry_id)} className={quietLink}>Edit details</Link>
          </div>
        </div>
        {headline && (
          <p className="sm:text-right">
            <span className="block text-5xl font-semibold tabular-nums tracking-tighter text-white sm:text-6xl">
              {headline.value}
            </span>
            <span className="text-sm text-white/60">{headline.caption}</span>
          </p>
        )}
      </header>

      <div className="mt-8">
        <StageRail rail={buildRail(data)} status={job.status} />
      </div>

      <div
        className="mt-8 rounded-2xl border border-white/10 p-5 sm:flex sm:items-center sm:justify-between sm:gap-6 sm:p-6"
        style={{ background: 'var(--tt-modal-bg)', boxShadow: 'var(--tt-modal-shadow)' }}
      >
        <p className="text-lg leading-snug text-white">{jobSentence(data, now)}</p>
        <div className="mt-4 flex shrink-0 flex-col items-center gap-1 sm:mt-0 sm:items-end">
          <ActionControl action={primary} primary busy={busy} onAction={onAction} />
          {secondary && <ActionControl action={secondary} busy={busy} onAction={onAction} />}
        </div>
      </div>

      <div className="mt-10">
        <JobSections data={data} />
      </div>
    </div>
  )
}
