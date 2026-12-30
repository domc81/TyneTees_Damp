'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { Check } from 'lucide-react'
import { dayMonth, focusRing } from '@/components/today/format'
import type { ReviewData } from '@/lib/job-review'
import { gbp, sentWhen } from './format'
import type { Sent } from './useReview'

interface DecisionBarProps {
  data: ReviewData
  sent: Sent | null
  sending: boolean
  sendError: string | null
  /** Why Send is off, if it is */
  blocked: string | null
  /** False while there are no finished documents to send */
  canOfferSend: boolean
  onSend: () => void
}

export function DecisionBar({ data, sent, sending, sendError, blocked, canOfferSend, onSend }: DecisionBarProps) {
  const sentinel = useRef<HTMLDivElement>(null)
  const [stuck, setStuck] = useState(false)
  const { quotation, job } = data

  useEffect(() => {
    if (!sentinel.current) return
    const observer = new IntersectionObserver(([entry]) => setStuck(!entry.isIntersecting))
    observer.observe(sentinel.current)
    return () => observer.disconnect()
  }, [])

  const action = sent ? (
    <div data-testid="review-sent" role="status" className="lg:text-right">
      <p className="flex items-center gap-2 text-base font-medium text-white lg:justify-end">
        <Check className="h-5 w-5 shrink-0 text-emerald-400" aria-hidden="true" />
        <span className="min-w-0 break-words">
          {sent.to ? `Sent to ${sent.to}${sent.at ? ` ${sentWhen(sent.at)}` : ''}` : 'These have already been sent'}
        </span>
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 lg:justify-end">
        <Link href={`/enquiries?highlight=${job.enquiry_id}`} className={`inline-flex min-h-11 items-center rounded text-sm text-white/70 underline hover:text-white ${focusRing}`}>
          View the job
        </Link>
        {quotation && job.survey_id && (
          <Link href={`/survey/${job.survey_id}/quotation/${quotation.id}`} className={`inline-flex min-h-11 items-center rounded text-sm text-white/70 underline hover:text-white ${focusRing}`}>
            Send again
          </Link>
        )}
        <Link href="/" className={`btn-primary inline-flex min-h-11 items-center text-sm ${focusRing}`}>
          Back to Today
        </Link>
      </div>
    </div>
  ) : canOfferSend ? (
    <div className="lg:text-right">
      <button
        type="button"
        data-testid="review-send"
        onClick={onSend}
        disabled={sending || !!blocked}
        aria-describedby="send-note"
        className={`btn-primary min-h-12 w-full text-base lg:w-auto lg:min-w-64 ${focusRing}`}
      >
        {sending ? 'Sending…' : 'Send to customer'}
      </button>
      <p id="send-note" className="mt-2 max-w-sm break-words text-center text-sm text-white/70 lg:ml-auto lg:text-right">
        {blocked ?? `to ${job.email}`}
      </p>
      {sendError && (
        <p role="alert" className="mt-1 max-w-sm text-center text-sm text-red-300 lg:ml-auto lg:text-right">
          {sendError}
        </p>
      )}
    </div>
  ) : null

  return (
    <>
      <div ref={sentinel} aria-hidden="true" className="h-px" />
      <div
        className={`z-20 rounded-b-2xl py-4 lg:sticky lg:top-0 lg:flex lg:items-center lg:justify-between lg:gap-8 ${
          stuck ? 'lg:-mx-4 lg:border-b lg:border-white/10 lg:bg-[var(--background-secondary)] lg:px-4 lg:shadow-lg' : ''
        }`}
      >
        <div className="min-w-0">
          {quotation ? (
            <>
              <p className="flex flex-wrap items-baseline gap-x-3 text-white">
                <span data-testid="review-total" className="text-5xl font-semibold tabular-nums tracking-tighter sm:text-6xl">
                  {gbp(quotation.total)}
                </span>
                <span className="text-base text-white/70">inc. VAT</span>
              </p>
              <p className="mt-1 text-sm text-white/60">
                {quotation.deposit > 0 ? `Deposit ${gbp(quotation.deposit)} · ` : ''}valid until {dayMonth(quotation.valid_until)}
              </p>
            </>
          ) : (
            <p className="text-3xl font-semibold tracking-tight text-white">No quote yet</p>
          )}
        </div>
        {action && (
          <div
            className={
              sent
                ? 'mt-4 min-w-0 lg:mt-0'
                : 'fixed inset-x-0 bottom-0 border-t border-white/10 bg-[var(--background-secondary)] px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 lg:static lg:border-0 lg:bg-transparent lg:p-0'
            }
          >
            {action}
          </div>
        )}
      </div>
    </>
  )
}
