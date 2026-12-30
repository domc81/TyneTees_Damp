import type { Rail } from '@/lib/job-page-rules'

const DOT = {
  past: 'h-2.5 w-2.5 bg-brand-500',
  current: 'h-4 w-4 bg-brand-400 ring-4 ring-brand-500/25',
  future: 'h-2.5 w-2.5 border border-white/30',
}

/** On a phone only the dots show, with the current stage written once underneath. */
export function StageRail({ rail, status }: { rail: Rail; status: string }) {
  const at = rail.steps.findIndex((s) => s.state === 'current')
  return (
    <nav aria-label="Job stage">
      <ol className="grid grid-cols-6">
        {rail.steps.map((step, i) => (
          <li
            key={step.key}
            aria-current={step.state === 'current' ? 'step' : undefined}
            data-status={step.state === 'current' ? status : undefined}
            className="relative flex flex-col items-center"
          >
            {i > 0 && (
              <span
                aria-hidden="true"
                className={`absolute right-1/2 top-[7px] h-0.5 w-full ${step.state === 'future' ? 'bg-white/10' : 'bg-brand-500'}`}
              />
            )}
            <span aria-hidden="true" className="relative flex h-4 w-4 items-center justify-center">
              {/* Masks the line behind a hollow dot */}
              <span className="absolute h-2.5 w-2.5 rounded-full" style={{ background: 'var(--background-secondary)' }} />
              <span className={`relative rounded-full ${DOT[step.state]}`} />
            </span>
            <span
              className={`sr-only text-center sm:not-sr-only sm:mt-2 sm:px-1 sm:text-sm ${
                step.state === 'current' ? 'font-semibold text-white' : 'text-white/60'
              }`}
            >
              {step.label}
            </span>
          </li>
        ))}
      </ol>
      {rail.marker ? (
        <p
          aria-current="step"
          data-status={status}
          className="mt-3 text-center text-base font-semibold text-amber-300"
        >
          {rail.marker}
        </p>
      ) : (
        <p aria-hidden="true" className="mt-3 text-center text-sm text-white/60 sm:hidden">
          <span className="text-base font-semibold text-white">{rail.steps[at].label}</span> · {at + 1} of{' '}
          {rail.steps.length}
        </p>
      )}
    </nav>
  )
}
