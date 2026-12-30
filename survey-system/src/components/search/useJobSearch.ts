'use client'

import { useCallback, useEffect, useState } from 'react'
import { cleanQuery, MIN_QUERY, type SearchResult } from '@/lib/job-search'

const DEBOUNCE_MS = 150

type Answer = { query: string; results: SearchResult[] } | { query: string; results: null }

/** Results for exactly what is typed now; an answer to an older query is never returned. */
export function useJobSearch(input: string) {
  const query = cleanQuery(input)
  const [answer, setAnswer] = useState<Answer | null>(null)
  const [online, setOnline] = useState(() => navigator.onLine)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const update = () => setOnline(navigator.onLine)
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    return () => {
      window.removeEventListener('online', update)
      window.removeEventListener('offline', update)
    }
  }, [])

  useEffect(() => {
    if (query.length < MIN_QUERY || !online) return
    const controller = new AbortController()
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(query)}`, { signal: controller.signal })
        if (!res.ok) throw new Error(`Search returned ${res.status}`)
        const { results } = (await res.json()) as { results: SearchResult[] }
        if (!controller.signal.aborted) setAnswer({ query, results })
      } catch {
        if (!controller.signal.aborted) setAnswer({ query, results: null })
      }
    }, DEBOUNCE_MS)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [query, online, attempt])

  const retry = useCallback(() => {
    setAnswer(null)
    setOnline(navigator.onLine)
    setAttempt((n) => n + 1)
  }, [])

  return { query, online, retry, answer: answer?.query === query ? answer : null }
}
