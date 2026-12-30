'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { focusRing } from '@/components/today/format'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { DecisionBar } from './DecisionBar'
import { Issues } from './Issues'
import { PriceDrivers } from './PriceDrivers'
import { QuotationPaper } from './QuotationPaper'
import { PaperSkeleton, ReportPaper } from './ReportPaper'
import { ReviewMenu } from './ReviewMenu'
import { ScrollPane } from './ScrollPane'
import { useReview } from './useReview'

const paperLink = `inline-flex min-h-11 items-center rounded text-sm text-white/70 underline hover:text-white ${focusRing}`
const bar = 'rounded-lg bg-white/10'

function Papers() {
  return (
    <div className="mt-6 grid gap-6 xl:grid-cols-2">
      {[0, 1].map((i) => (
        <div key={i} className="theme-native">
          <div className="relative h-[60vh] overflow-hidden rounded-2xl shadow-lg xl:h-[calc(100vh-11rem)] xl:min-h-[32rem]">
            <PaperSkeleton />
          </div>
        </div>
      ))}
    </div>
  )
}

export default function ReviewScreen({ enquiryId }: { enquiryId: string }) {
  const review = useReview(enquiryId)
  const [confirmRebuild, setConfirmRebuild] = useState(false)
  const { data, sent, working, loadError } = review

  if (!data) {
    if (loadError) {
      return (
        <div role="alert" className="mx-auto max-w-6xl py-16">
          <h1 className="text-2xl font-semibold text-white">{loadError}</h1>
          <p className="mt-2 text-white/70">Check your connection and try again.</p>
          <div className="mt-6 flex flex-wrap items-center gap-4">
            <button type="button" onClick={() => void review.reload()} className={`btn-primary min-h-11 ${focusRing}`}>
              Try again
            </button>
            <Link href="/" className={paperLink}>Back to Today</Link>
          </div>
        </div>
      )
    }
    return (
      <div role="status" aria-label="Loading the quote and report" className="mx-auto max-w-6xl">
        <div className="animate-pulse motion-reduce:animate-none">
          <div className={`${bar} h-8 w-56`} />
          <div className={`${bar} mt-3 h-4 w-80 max-w-full`} />
          <div className={`${bar} mt-8 h-14 w-72 max-w-full`} />
        </div>
        <Papers />
      </div>
    )
  }

  const { job, quotation, report, price, documents } = data
  const busy = working !== null || review.sending
  const preparing = !sent && (documents.status === 'running' || working === 'prepare')
  const submitted = !!job.survey_id && !data.issues.some((i) => i.id === 'not_submitted')
  const unprepared = !sent && !preparing && submitted && documents.status !== 'ready'
  const editable = !sent && quotation?.status === 'draft' && !preparing
  // The panel below explains the documents state, so it is not repeated as an issue
  const issues = sent || preparing ? [] : data.issues.filter((i) => !i.id.startsWith('documents_'))
  const blockers = data.issues.filter((i) => i.severity === 'block')
  const blocked =
    working === 'price' || working === 'update' || working === 'rebuild'
      ? 'Updating…'
      : loadError
        ? 'Reload this page before sending.'
        : blockers.length > 1
          ? `${blockers.length} things to fix first, listed below.`
          : (blockers[0]?.message ?? (!quotation || !report ? 'There is nothing to send yet.' : null))

  const fix = (kind: 'prepare' | 'update_quote' | 'rebuild_report') => {
    if (kind === 'prepare') void review.prepare()
    else if (kind === 'update_quote') void review.updateQuote()
    else setConfirmRebuild(true)
  }

  return (
    <div className="mx-auto max-w-6xl pb-44 lg:pb-8">
      <Link href="/" className={`inline-flex min-h-11 items-center gap-2 rounded text-sm text-white/70 hover:text-white ${focusRing}`}>
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Today
      </Link>
      <header className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight text-white">{job.customer || 'Customer'}</h1>
          <p className="mt-1 text-sm text-white/60">{[job.address, job.job_number].filter(Boolean).join(' · ')}</p>
        </div>
        <ReviewMenu
          jobHref={`/jobs/${job.enquiry_id}`}
          onRebuild={editable && report && !busy ? () => setConfirmRebuild(true) : undefined}
          onUpdateQuote={editable && !busy ? () => void review.updateQuote() : undefined}
        />
      </header>

      {!job.survey_id ? (
        <div className="py-12">
          <p className="text-lg text-white">There is no survey for this job yet, so there is nothing to send.</p>
          <Link href={`/jobs/${job.enquiry_id}`} className={`btn-primary mt-6 inline-flex min-h-11 items-center ${focusRing}`}>
            Open job
          </Link>
        </div>
      ) : (
        <>
          <DecisionBar
            data={data}
            sent={sent}
            sending={review.sending}
            sendError={review.sendError}
            blocked={blocked}
            canOfferSend={!preparing && !unprepared}
            onSend={() => void review.send()}
          />
          <Issues issues={issues} busy={busy} onFix={fix} />

          {loadError && (
            <p role="status" className="mt-2 text-sm text-amber-300">
              Could not refresh this page.{' '}
              <button type="button" onClick={() => void review.reload()} className={`min-h-11 rounded underline ${focusRing}`}>
                Try again
              </button>
            </p>
          )}

          {preparing && (
            <>
              <p role="status" className="mt-6 text-base text-white/70">
                Preparing the quote and report. This takes about a minute.
              </p>
              <Papers />
            </>
          )}

          {unprepared && (
            <div className="py-8">
              <p data-testid="review-issue" className="max-w-xl text-lg text-white">
                {documents.error || 'The quote and report have not been prepared yet.'}
              </p>
              <button type="button" disabled={busy} onClick={() => void review.prepare()} className={`btn-primary mt-6 min-h-11 ${focusRing}`}>
                Prepare quote and report
              </button>
            </div>
          )}

          {!preparing && (quotation || report) && (
            <>
              <div className="mt-6 grid items-start gap-8 xl:grid-cols-2 xl:gap-6">
                {quotation && (
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-4">
                      <h2 className="mr-auto text-lg font-semibold text-white">Quotation</h2>
                      <Link href={`/survey/${job.survey_id}/costing`} className={paperLink}>Full costing</Link>
                      <a href={`/api/quotation-pdf/${quotation.id}`} target="_blank" rel="noreferrer" className={paperLink}>PDF</a>
                    </div>
                    <ScrollPane label="Quotation">
                      <QuotationPaper quotation={quotation} />
                    </ScrollPane>
                  </div>
                )}
                {report && (
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-4">
                      <h2 className="mr-auto text-lg font-semibold text-white">Report</h2>
                      <Link href={report.editor_url} className={paperLink}>Edit report</Link>
                      <a href={report.preview_url} target="_blank" rel="noreferrer" className={paperLink}>Open full size</a>
                    </div>
                    {working === 'rebuild' ? (
                      <p role="status" className="py-4 text-white/70">Rebuilding the report. This takes about a minute.</p>
                    ) : (
                      <ReportPaper key={review.reportVersion} url={report.preview_url} />
                    )}
                  </div>
                )}
              </div>
              {quotation && editable && price && <PriceDrivers price={price} busy={busy} onSave={review.changePrice} />}
            </>
          )}
        </>
      )}

      <ConfirmDialog
        open={confirmRebuild}
        title="Rebuild the report?"
        message="Edits made to the report will be replaced."
        confirmLabel="Rebuild report"
        onCancel={() => setConfirmRebuild(false)}
        onConfirm={() => {
          setConfirmRebuild(false)
          void review.rebuild()
        }}
      />
    </div>
  )
}
