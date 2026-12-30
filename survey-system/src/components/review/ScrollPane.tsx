'use client'

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { focusRing } from '@/components/today/format'

/** Says there is more below; goes away at the end. */
export function MoreFade() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 bottom-0 h-12 rounded-b-2xl bg-gradient-to-t from-[rgba(15,23,42,0.22)] to-transparent"
    />
  )
}

export const hasMore = (el: Element) => el.scrollHeight - el.scrollTop - el.clientHeight > 4

/** At xl, a frame the height of the window that scrolls by itself; below that, plain flow. */
export function ScrollPane({ label, children }: { label: string; children: ReactNode }) {
  const scroller = useRef<HTMLDivElement>(null)
  const content = useRef<HTMLDivElement>(null)
  const [more, setMore] = useState(false)
  const update = useCallback(() => {
    if (scroller.current) setMore(hasMore(scroller.current))
  }, [])

  useEffect(() => {
    const observer = new ResizeObserver(update)
    if (scroller.current) observer.observe(scroller.current)
    if (content.current) observer.observe(content.current)
    return () => observer.disconnect()
  }, [update])

  return (
    <div className="relative">
      <div
        ref={scroller}
        role="region"
        aria-label={label}
        tabIndex={0}
        onScroll={update}
        className={`rounded-2xl xl:h-[calc(100vh-11rem)] xl:min-h-[32rem] xl:overflow-y-auto xl:overscroll-contain ${focusRing}`}
      >
        <div ref={content}>{children}</div>
      </div>
      {more && <MoreFade />}
    </div>
  )
}
