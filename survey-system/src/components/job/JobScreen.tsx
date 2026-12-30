'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { toast } from 'sonner'
import { focusRing } from '@/components/today/format'
import { MarkPaidDialog } from '@/components/today/MarkPaidDialog'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import type { JobAction, JobPageData, JobPayment } from '@/lib/job-page-rules'
import { quietLink } from './Fold'
import { JobView } from './JobView'

const bar = 'rounded-lg bg-white/10'
const NO_CONNECTION = 'No connection. Please try again.'

async function post(url: string, body?: unknown) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  }).catch(() => null)
  if (!res) throw new Error(NO_CONNECTION)
  if (!res.ok) throw new Error((await res.json().catch(() => null))?.error || 'That did not work. Please try again.')
}

function Skeleton() {
  return (
    <div role="status" aria-label="Loading the job" className="mx-auto max-w-4xl animate-pulse pt-11 motion-reduce:animate-none">
      <div className={`${bar} h-8 w-56`} />
      <div className={`${bar} mt-3 h-4 w-80 max-w-full`} />
      <div className={`${bar} mt-12 h-4 w-full`} />
      <div className={`${bar} mt-10 h-24 w-full`} />
      <div className={`${bar} mt-10 h-48 w-full`} />
    </div>
  )
}

export default function JobScreen({ enquiryId }: { enquiryId: string }) {
  const [data, setData] = useState<JobPageData | null>(null)
  const [failure, setFailure] = useState<'missing' | 'failed' | null>(null)
  const [paying, setPaying] = useState<JobPayment | null>(null)
  const [reminding, setReminding] = useState(false)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/jobs/${enquiryId}`, { cache: 'no-store' })
      if (res.status === 404 || res.status === 400) return setFailure('missing')
      if (!res.ok) throw new Error(String(res.status))
      setData((await res.json()) as JobPageData)
      setFailure(null)
    } catch {
      setFailure('failed')
    }
  }, [enquiryId])

  useEffect(() => {
    void load()
  }, [load])

  const run = async (url: string, body: unknown, done: string) => {
    setBusy(true)
    try {
      await post(url, body)
      toast.success(done)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : NO_CONNECTION)
    }
    await load()
    setBusy(false)
    setPaying(null)
    setReminding(false)
  }

  const onAction = (action: Extract<JobAction, { kind: 'paid' | 'remind' }>) => {
    if (action.kind === 'paid') setPaying(action.payment)
    else setReminding(true)
  }
  const closePaying = useCallback(() => setPaying(null), [])
  const closeReminding = useCallback(() => setReminding(false), [])

  if (!data) {
    if (!failure) return <Skeleton />
    return (
      <div role="alert" className="mx-auto max-w-4xl py-16">
        <h1 className="text-2xl font-semibold text-white">
          {failure === 'missing' ? 'This job could not be found.' : 'The job could not be loaded.'}
        </h1>
        <div className="mt-6 flex flex-wrap items-center gap-4">
          {failure === 'failed' && (
            <button type="button" onClick={() => void load()} className={`btn-secondary min-h-11 ${focusRing}`}>
              Try again
            </button>
          )}
          <Link href="/" className={quietLink}>Back to Today</Link>
        </div>
      </div>
    )
  }

  const customer = data.job.customer || 'the customer'

  return (
    <>
      {failure && (
        <p role="status" className="mx-auto max-w-4xl text-sm text-amber-300">
          Could not refresh this page.{' '}
          <button type="button" onClick={() => void load()} className={`min-h-11 rounded underline ${focusRing}`}>
            Try again
          </button>
        </p>
      )}
      <JobView data={data} now={new Date()} busy={busy} onAction={onAction} />
      {paying && (
        <MarkPaidDialog
          task={{
            customer: data.job.customer,
            money: { amount: paying.amount, label: paying.type === 'deposit' ? 'Deposit' : 'Survey fee' },
          }}
          busy={busy}
          onCancel={closePaying}
          onConfirm={(method) =>
            void run(`/api/payments/${paying.id}/mark-paid`, { method }, `Payment recorded for ${customer}`)
          }
        />
      )}
      <ConfirmDialog
        open={reminding}
        title="Send a reminder?"
        message={`Email ${customer} a short reminder with a link to their quote?`}
        confirmLabel="Send reminder"
        busy={busy}
        onCancel={closeReminding}
        onConfirm={() => void run(`/api/jobs/${enquiryId}/remind`, undefined, `Reminder sent to ${customer}`)}
      />
    </>
  )
}
