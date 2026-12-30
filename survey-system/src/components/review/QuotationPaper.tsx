// The quotation as the customer sees it at /q. Literal colours: it must not follow the theme.

import type { CustomerQuotationLine } from '@/lib/quotation-presentation'
import type { ReviewData } from '@/lib/job-review'
import { gbp } from './format'

const day = (value: string) =>
  new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/London' })

const label = 'text-xs font-semibold uppercase tracking-wider text-[#6B7280]'

function Line({ line, tone = 'text-[#1F2937]' }: { line: CustomerQuotationLine; tone?: string }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-[#F3F4F6] px-4 py-3">
      <span className="min-w-0 text-sm text-[#374151]">{line.label}</span>
      <span className={`text-sm font-semibold tabular-nums ${tone}`}>{gbp(line.amount)}</span>
    </div>
  )
}

function Row({ name, value, strong }: { name: string; value: string; strong?: boolean }) {
  return (
    <div className="flex justify-between gap-4 text-sm">
      <span className={strong ? 'font-semibold text-[#374151]' : 'text-[#6B7280]'}>{name}</span>
      <span className={`tabular-nums text-[#1F2937] ${strong ? 'font-bold' : ''}`}>{value}</span>
    </div>
  )
}

export function QuotationPaper({ quotation }: { quotation: NonNullable<ReviewData['quotation']> }) {
  const { view } = quotation
  return (
    <div className="theme-native">
      <article className="overflow-hidden rounded-2xl bg-white text-[#1F2937] shadow-lg">
        <div className="flex flex-wrap items-start justify-between gap-4 bg-[#1E3A5F] p-6">
          <div className="min-w-0">
            <p className="text-lg font-bold text-[#fff]">{quotation.company_name}</p>
            <p className="mt-2 text-sm text-[#BFDBFE]">{quotation.company_phone}</p>
            <p className="break-all text-sm text-[#BFDBFE]">{quotation.company_email}</p>
          </div>
          <div className="text-right">
            <p className="text-2xl font-bold tracking-widest text-[#fff]">QUOTATION</p>
            <p className="mt-1 font-mono text-sm text-[#BFDBFE]">{quotation.number}</p>
            <p className="mt-2 text-xs text-[#93C5FD]">Date: {day(quotation.created_at)}</p>
            <p className="text-xs text-[#93C5FD]">Valid until: {day(quotation.valid_until)}</p>
          </div>
        </div>

        <div className="space-y-6 p-6">
          <div className="grid gap-4 border-b border-[#E5E7EB] pb-6 sm:grid-cols-2">
            <div>
              <p className={label}>Prepared for</p>
              <p className="mt-2 font-semibold text-[#111827]">{quotation.customer_name || '—'}</p>
              {quotation.customer_address && <p className="mt-1 text-sm text-[#6B7280]">{quotation.customer_address}</p>}
            </div>
            <div>
              <p className={label}>Site address</p>
              <p className="mt-2 text-sm text-[#374151]">{quotation.site_address || '—'}</p>
            </div>
          </div>

          {quotation.surveyor_name && (
            <p className="text-sm font-medium text-[#374151]">
              Surveyed by {quotation.surveyor_name}
              {quotation.surveyor_qualifications && <span className="font-normal text-[#6B7280]"> · {quotation.surveyor_qualifications}</span>}
            </p>
          )}

          <div>
            <p className={`${label} mb-3`}>Proposed Works</p>
            <div className="overflow-hidden rounded-xl border border-[#E5E7EB]">
              {view.groups.map((group) => (
                <div key={group.surveyType}>
                  <p className={`${label} border-b border-[#E5E7EB] bg-[#F3F4F6] px-4 py-2`}>{group.heading}</p>
                  {group.lines.map((line) => (
                    <Line key={line.key} line={line} />
                  ))}
                </div>
              ))}
              {view.overheadLine && <Line line={view.overheadLine} />}
              {(view.groups.length > 0 || view.overheadLine) && (
                <div className="bg-[#F9FAFB] px-4 py-3">
                  <Row strong name="Works subtotal" value={gbp(view.worksSubtotal)} />
                </div>
              )}
              {view.hasOptional && (
                <>
                  <p className="border-t border-[#E5E7EB] bg-[#FFFBEB] px-4 py-2 text-xs font-semibold uppercase tracking-wider text-[#B45309]">
                    Optional Works
                  </p>
                  {view.optionalLines.map((line) => (
                    <Line key={line.key} line={line} tone="text-[#B45309]" />
                  ))}
                  <div className="bg-[#FFFBEB] px-4 py-3">
                    <Row strong name="Optional Works Subtotal" value={gbp(view.optionalSubtotal)} />
                  </div>
                </>
              )}
            </div>
            <p className="mt-2 text-xs text-[#6B7280]">The full scope of works for each item is set out in your survey report.</p>
          </div>

          <div className="space-y-2 rounded-xl border border-[#E5E7EB] p-4">
            <p className={`${label} mb-3`}>Summary</p>
            <Row name="Works subtotal" value={gbp(view.worksSubtotal)} />
            {view.hasOptional && (
              <>
                <Row name="Optional Works" value={gbp(view.optionalSubtotal)} />
                <Row strong name="Subtotal (exc. VAT)" value={gbp(view.subtotalExVat)} />
              </>
            )}
            <Row name={`VAT (${Math.round(view.vatRate * 100)}%)`} value={gbp(view.vatAmount)} />
            <div className="flex items-center justify-between gap-4 border-t-2 border-[#1E3A5F] pt-3">
              <span className="font-bold text-[#111827]">Total (inc. VAT)</span>
              <span className="text-xl font-bold tabular-nums text-[#1E3A5F]">{gbp(view.totalInclVat)}</span>
            </div>
            {view.depositPercentage > 0 && (
              <>
                <Row name={`Deposit required (${Math.round(view.depositPercentage * 100)}%)`} value={gbp(view.depositAmount)} />
                <Row name="Balance due on completion" value={gbp(view.balanceDue)} />
              </>
            )}
          </div>

          {[
            ['Terms & Conditions', quotation.terms],
            ['Notes', quotation.notes],
          ].map(
            ([title, text]) =>
              text && (
                <div key={title}>
                  <p className={`${label} mb-2`}>{title}</p>
                  <div
                    tabIndex={0}
                    className="max-h-40 overflow-y-auto whitespace-pre-line rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] p-4 text-sm text-[#6B7280]"
                  >
                    {text}
                  </div>
                </div>
              )
          )}
        </div>
      </article>
    </div>
  )
}
