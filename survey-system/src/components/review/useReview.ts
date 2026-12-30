'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import type { ReviewData } from '@/lib/job-review'

const POLL_MS = 4000

export interface Sent {
  /** Empty when the server could not say */
  at: string
  to: string
}

export interface PriceChange {
  section_key: string
  survey_type: string
  adjustment_pct?: number
  is_included?: boolean
}

export type Working = 'prepare' | 'rebuild' | 'update' | 'price' | null

async function call(url: string, method: string, body?: unknown) {
  const res = await fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const data = await res.json().catch(() => null)
  return { res, data }
}

const FAILED = 'That did not work. Please try again.'

const message = (err: unknown) =>
  err instanceof Error && !(err instanceof TypeError) ? err.message : 'No connection. Please try again.'

export function useReview(enquiryId: string) {
  const [data, setData] = useState<ReviewData | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [working, setWorking] = useState<Working>(null)
  const [sending, setSending] = useState(false)
  const [sendError, setSendError] = useState<string | null>(null)
  const [localSent, setLocalSent] = useState<Sent | null>(null)
  // Reloads the report preview after it has been rewritten
  const [reportVersion, setReportVersion] = useState(0)
  const requested = useRef(0)
  const applied = useRef(0)
  const inFlight = useRef(false)
  const base = `/api/jobs/${enquiryId}`

  const apply = useCallback((next: ReviewData, seq: number) => {
    if (seq < applied.current) return
    applied.current = seq
    setData(next)
    setLoadError(null)
  }, [])

  const load = useCallback(async () => {
    const seq = ++requested.current
    try {
      const res = await fetch(`${base}/review`, { cache: 'no-store' })
      if (res.status === 404) throw new Error('This job could not be found.')
      if (!res.ok) throw new Error('This job could not be loaded.')
      apply(await res.json(), seq)
    } catch (err) {
      if (seq >= applied.current) setLoadError(message(err))
    }
  }, [base, apply])

  useEffect(() => {
    void load()
  }, [load])

  const running = data?.documents.status === 'running'
  useEffect(() => {
    if (!running) return
    const poll = () => {
      if (document.visibilityState === 'visible') void load()
    }
    const timer = setInterval(poll, POLL_MS)
    document.addEventListener('visibilitychange', poll)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', poll)
    }
  }, [running, load])

  const documents = async (kind: 'prepare' | 'rebuild') => {
    if (!data?.job.survey_id) return
    setWorking(kind)
    try {
      const { res, data: body } = await call(
        `/api/surveys/${data.job.survey_id}/documents`,
        'POST',
        kind === 'prepare' ? { manual: true } : { rebuildReport: true }
      )
      if (!res.ok) throw new Error(body?.error || FAILED)
      if (body?.status === 'failed' || body?.status === 'not_submitted') throw new Error(body.error || FAILED)
      if (kind === 'rebuild' && body?.status === 'ready') toast.success('Report rebuilt')
    } catch (err) {
      toast.error(message(err))
    }
    await load()
    setReportVersion((v) => v + 1)
    setWorking(null)
  }

  /** Both calls answer with the whole screen. True when it worked. */
  const reprice = async (kind: 'update' | 'price', change?: PriceChange) => {
    setWorking(kind)
    const seq = ++requested.current
    try {
      const { res, data: body } =
        kind === 'price'
          ? await call(`${base}/price`, 'PATCH', change)
          : await call(`${base}/update-quote`, 'POST')
      if (!res.ok) throw new Error(body?.error || FAILED)
      apply(body as ReviewData, seq)
      toast.success('Quote updated')
      return true
    } catch (err) {
      toast.error(message(err))
      void load()
      return false
    } finally {
      setWorking(null)
    }
  }

  const send = async () => {
    const surveyId = data?.job.survey_id
    const to = data?.job.email
    if (inFlight.current || !surveyId || !to) return
    inFlight.current = true
    setSending(true)
    setSendError(null)
    try {
      const approval = await call(`${base}/approve-report`, 'POST')
      if (!approval.res.ok) throw new Error(approval.data?.error || FAILED)

      const { res, data: body } = await call(`/api/surveys/${surveyId}/approve-and-send`, 'POST', {})
      if (res.ok) {
        setLocalSent({ at: new Date().toISOString(), to: body?.sentTo || to })
      } else if (res.status === 409 && body?.alreadySent) {
        setLocalSent({ at: body.lastSentAt || '', to: body.lastSentTo || '' })
      } else {
        throw new Error(body?.error || 'The email could not be sent. Please try again.')
      }
    } catch (err) {
      setSendError(message(err))
    }
    await load()
    // The preview's banner says whether the report is published
    setReportVersion((v) => v + 1)
    inFlight.current = false
    setSending(false)
  }

  return {
    data,
    loadError,
    reload: load,
    working,
    sending,
    sendError,
    sent: (data?.sent ?? localSent) as Sent | null,
    reportVersion,
    prepare: () => documents('prepare'),
    rebuild: () => documents('rebuild'),
    updateQuote: () => reprice('update'),
    changePrice: (change: PriceChange) => reprice('price', change),
    send,
  }
}
