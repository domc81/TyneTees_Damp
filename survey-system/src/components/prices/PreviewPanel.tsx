import { focusRing, money } from '@/components/today/format'
import type { Preview } from './useLivePreview'

const signed = (n: number) => `${n > 0 ? '+' : '−'}${money(Math.abs(n))}`

interface PreviewPanelProps {
  preview: Preview
  /** False until a price has been edited: there is nothing to compare yet */
  changed: boolean
  editable: boolean
  onRetry: () => void
}

export function PreviewPanel({ preview, changed, editable, onRetry }: PreviewPanelProps) {
  const { status, jobs } = preview
  const working = status === 'working'
  const unchanged = status === 'ready' && jobs?.every((j) => j.diff.ex === 0)

  return (
    <section
      aria-labelledby="preview-title"
      className="rounded-2xl border border-white/10 p-5"
      style={{ background: 'var(--tt-modal-bg)', boxShadow: 'var(--tt-modal-shadow)' }}
    >
      <h2 id="preview-title" className="text-lg font-semibold tracking-tight text-white">
        {changed ? 'What this does to five example jobs' : 'Five example jobs at today’s prices'}
      </h2>
      <p role="status" className="mt-1 text-sm text-white/70">
        {status === 'failed' ? '' : working ? 'Working it out…' : !changed ? (editable ? 'Change a price to see what it does to these.' : 'Prices before VAT') : unchanged ? 'No difference' : 'Prices before VAT'}
      </p>

      {status === 'failed' ? (
        <div role="alert">
          <p className="text-sm text-amber-300">We could not price the example jobs. Your changes are still here.</p>
          <button type="button" onClick={onRetry} className={`btn-secondary mt-3 min-h-11 text-sm ${focusRing}`}>
            Try again
          </button>
        </div>
      ) : !jobs ? (
        <div className="mt-3 space-y-4" aria-hidden="true">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="h-12 animate-pulse rounded bg-white/5 motion-reduce:animate-none" />
          ))}
        </div>
      ) : !changed ? (
        <ul className="mt-2 divide-y divide-white/10">
          {jobs.map((job) => (
            <li key={job.id} className="flex items-baseline justify-between gap-4 py-3">
              <p className="text-sm text-white">{job.name}</p>
              <p className="shrink-0 text-right tabular-nums">
                <span className="block text-base font-semibold text-white">{money(job.today.ex)}</span>
                <span className="block text-xs text-white/60">{money(job.today.inc)} with VAT</span>
              </p>
            </li>
          ))}
        </ul>
      ) : (
        <ul className="mt-2 divide-y divide-white/10">
          {jobs.map((job) => (
            <li key={job.id} className="py-3">
              <p className="text-sm text-white">{job.name}</p>
              <dl className="mt-1 grid grid-cols-[1fr_1.4fr_1fr] gap-2 tabular-nums">
                <div>
                  <dt className="text-xs text-white/60">Today</dt>
                  <dd className="text-sm text-white/70">{money(job.today.ex)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-white/60">New</dt>
                  <dd className="text-sm font-semibold text-white">{working ? '…' : money(job.next.ex)}</dd>
                  {!working && <dd className="whitespace-nowrap text-xs text-white/60">{money(job.next.inc)} with VAT</dd>}
                </div>
                <div className="text-right">
                  <dt className="text-xs text-white/60">Difference</dt>
                  <dd className={`text-sm ${!working && job.diff.ex !== 0 ? 'font-semibold text-amber-300' : 'text-white/60'}`}>
                    {working ? '…' : job.diff.ex === 0 ? 'None' : signed(job.diff.ex)}
                  </dd>
                </div>
              </dl>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
