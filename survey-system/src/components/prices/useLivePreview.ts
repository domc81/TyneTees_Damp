'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { countChanges, type Draft, type PreviewJob } from '@/lib/price-book'

export interface Preview {
  status: 'working' | 'ready' | 'failed'
  jobs: PreviewJob[] | null
}

/** Debounced; an older request is aborted so only the latest answer is shown. */
export function useLivePreview(draft: Draft, version: number) {
  const [preview, setPreview] = useState<Preview>({ status: 'working', jobs: null })
  const [attempt, setAttempt] = useState(0)
  const body = JSON.stringify(draft)
  const first = useRef(true)

  useEffect(() => {
    const controller = new AbortController()
    setPreview((p) => ({ ...p, status: 'working' }))
    const delay = first.current || countChanges(JSON.parse(body)) === 0 ? 0 : 500
    const timer = setTimeout(async () => {
      first.current = false
      try {
        const res = await fetch('/api/admin/prices/preview', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body,
          signal: controller.signal,
        })
        if (!res.ok) throw new Error(`preview ${res.status}`)
        const { jobs } = await res.json()
        if (!controller.signal.aborted) setPreview({ status: 'ready', jobs })
      } catch (err) {
        if (controller.signal.aborted) return
        console.error('Price preview failed:', err)
        setPreview({ status: 'failed', jobs: null })
      }
    }, delay)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [body, version, attempt])

  const retry = useCallback(() => setAttempt((n) => n + 1), [])
  return { preview, retry }
}
