import { focusRing } from './format'

const bar = 'rounded-lg bg-white/10'

export function TodaySkeleton() {
  return (
    <div role="status" aria-label="Loading your list" className="mx-auto max-w-4xl animate-pulse motion-reduce:animate-none">
      <div className={`${bar} h-4 w-64 max-w-full`} />
      <div className={`${bar} mt-4 h-14 w-72 max-w-full`} />
      <div className={`${bar} mt-4 h-4 w-96 max-w-full`} />
      <div className="mt-8 rounded-2xl border border-white/10 bg-white/[0.04] p-7">
        <div className={`${bar} h-7 w-48`} />
        <div className={`${bar} mt-3 h-4 w-72 max-w-full`} />
        <div className={`${bar} mt-5 h-4 w-80 max-w-full`} />
        <div className={`${bar} mt-6 h-11 w-40`} />
      </div>
      {[0, 1, 2].map((i) => (
        <div key={i} className="flex items-center justify-between gap-4 border-b border-white/10 py-5">
          <div className="min-w-0 flex-1">
            <div className={`${bar} h-4 w-40`} />
            <div className={`${bar} mt-2 h-3 w-64 max-w-full`} />
          </div>
          <div className={`${bar} h-11 w-32`} />
        </div>
      ))}
    </div>
  )
}

export function LoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <div role="alert" className="mx-auto max-w-4xl py-16">
      <h1 className="text-2xl font-semibold text-white">Your list could not be loaded</h1>
      <p className="mt-2 text-white/70">There may still be things that need you. Check your connection and try again.</p>
      <button type="button" onClick={onRetry} className={`btn-primary mt-6 min-h-11 ${focusRing}`}>
        Try again
      </button>
    </div>
  )
}
