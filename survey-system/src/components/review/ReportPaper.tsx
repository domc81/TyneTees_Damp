'use client'

import { useState } from 'react'

export function ReportPaper({ url }: { url: string }) {
  const [loaded, setLoaded] = useState(false)
  return (
    <div className="theme-native">
      <div className="relative h-[60vh] overflow-hidden rounded-2xl bg-white shadow-lg md:h-[75vh] xl:h-[calc(100vh-13rem)]">
        {!loaded && <PaperSkeleton />}
        <iframe src={url} title="Survey report as the customer will see it" onLoad={() => setLoaded(true)} className="h-full w-full" />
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
