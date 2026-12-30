'use client'

import { useEffect, useRef, useState } from 'react'
import { hasMore, MoreFade } from './ScrollPane'

export function ReportPaper({ url }: { url: string }) {
  const [loaded, setLoaded] = useState(false)
  const [more, setMore] = useState(false)
  const stop = useRef<() => void>()
  useEffect(() => () => stop.current?.(), [])

  // Same origin, so the report's own scroll position can drive the fade
  const watch = (frame: HTMLIFrameElement) => {
    stop.current?.()
    const win = frame.contentWindow
    const doc = frame.contentDocument
    if (!win || !doc?.body) return
    doc.documentElement.style.overscrollBehavior = 'contain'
    const update = () => setMore(hasMore(doc.scrollingElement ?? doc.documentElement))
    const observer = new ResizeObserver(update)
    observer.observe(doc.body)
    observer.observe(frame)
    win.addEventListener('scroll', update, { passive: true })
    update()
    stop.current = () => {
      observer.disconnect()
      win.removeEventListener('scroll', update)
    }
  }

  return (
    <div className="theme-native">
      <div className="relative h-[60vh] overflow-hidden rounded-2xl bg-white shadow-lg md:h-[75vh] xl:h-[calc(100vh-11rem)] xl:min-h-[32rem]">
        {!loaded && <PaperSkeleton />}
        <iframe
          src={url}
          title="Survey report as the customer will see it"
          tabIndex={0}
          onLoad={(e) => {
            setLoaded(true)
            watch(e.currentTarget)
          }}
          className="h-full w-full"
        />
        {more && <MoreFade />}
      </div>
    </div>
  )
}

export function PaperSkeleton() {
  return (
    <div aria-hidden="true" className="absolute inset-0 animate-pulse space-y-4 bg-white p-6 motion-reduce:animate-none">
      <div className="h-16 rounded-lg bg-[#E5E7EB]" />
      {['w-1/2', 'w-full', 'w-5/6', 'w-full', 'w-2/3', 'w-full', 'w-3/4'].map((width, i) => (
        <div key={i} className={`h-4 rounded bg-[#E5E7EB] ${width}`} />
      ))}
    </div>
  )
}
