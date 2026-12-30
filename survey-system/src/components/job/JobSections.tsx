// The folded detail under the current action. A section with nothing in it is not shown.

import { dayMonth, longDate, money, plural } from '@/components/today/format'
import { detailsHref, type JobPageData, type JobSurvey } from '@/lib/job-page-rules'
import { humanizeActivityTitle } from '@/lib/status-labels'
import { Facts, Fold, Links } from './Fold'

const BOOKING: Record<string, string> = {
  provisional: 'Held until the fee is paid',
  scheduled: 'Booked',
  completed: 'Done',
  no_show: 'Customer was not there',
}
const QUOTE: Record<string, string> = {
  draft: 'Not sent',
  sent: 'Sent',
  viewed: 'Opened',
  accepted: 'Accepted',
  declined: 'Declined',
  superseded: 'Replaced',
  expired: 'Run out',
}
const REPORT: Record<string, string> = { draft: 'Draft', generated: 'Ready to check', published: 'Published' }
const PAYMENT: Record<string, string> = {
  pending: 'Not paid',
  paid: 'Paid',
  refunded: 'Refunded',
  cancelled: 'Cancelled',
  failed: 'Failed',
}
const METHOD: Record<string, string> = {
  bank_transfer: 'Bank transfer',
  card_phone: 'Card over the phone',
  cash: 'Cash',
  cheque: 'Cheque',
  online: 'Online',
}
const TYPE = { survey_fee: 'Survey fee', deposit: 'Deposit' }

const submitted = (s: JobSurvey) => (s.completed ? 'Submitted' : 'Not submitted yet')
const joined = (...parts: (string | null | undefined)[]) => parts.filter(Boolean).join(' · ')

export function JobSections({ data }: { data: JobPageData }) {
  const { job, survey, booking, quotation: q, report, payments, history } = data
  const base = survey && `/survey/${survey.id}`
  const when = booking && `${longDate(booking.date)} at ${booking.start_time.slice(0, 5)}`
  const paid = payments.filter((p) => p.status === 'paid').length
  const unpaid = payments.filter((p) => p.status === 'pending').length

  return (
    <div className="divide-y divide-white/10 border-y border-white/10">
      <Fold title="Customer and site" summary={joined(job.phone, job.email) || job.address}>
        <Facts
          rows={[
            ['Phone', job.phone],
            ['Email', job.email],
            ['Address', job.address],
            ['Reported problem', job.problem],
            ['Notes', job.notes],
            ['Source', job.source],
          ]}
        />
        <Links items={[['Edit details', detailsHref(job.enquiry_id)]]} />
      </Fold>

      {(survey || booking) && (
        <Fold title="Survey" summary={joined(when, survey && submitted(survey))}>
          <Facts
            rows={[
              ['Booked for', when],
              ['Surveyor', booking?.surveyor],
              ['Booking', booking && (BOOKING[booking.status] ?? booking.status)],
              ['Survey', survey && `${survey.number}, ${submitted(survey).toLowerCase()}`],
            ]}
          />
          {survey && (
            <Links
              items={[
                ['Open survey hub', `/surveys/${survey.id}`],
                ['Wizard', `${base}/wizard`],
                ['Installer info', `${base}/installer-info`],
                ...(q ? [] : [['Costing', `${base}/costing`] as [string, string]]),
              ]}
            />
          )}
          {data.other_surveys.length > 0 && (
            <div className="mt-3">
              <p className="text-sm text-white/60">Other surveys on this job</p>
              <Links items={data.other_surveys.map((s) => [`${s.number}, ${submitted(s).toLowerCase()}`, `/surveys/${s.id}`])} />
            </div>
          )}
        </Fold>
      )}

      {q && survey && (
        <Fold title="Quote" summary={joined(q.number, QUOTE[q.status] ?? q.status, money(q.total))}>
          <Facts
            rows={[
              ['Number', q.number],
              ['Status', QUOTE[q.status] ?? q.status],
              ['Total, inc. VAT', money(q.total)],
              ['Deposit', money(q.deposit)],
              ['Valid until', q.valid_until && dayMonth(q.valid_until)],
            ]}
          />
          <Links
            items={[
              ['Costing', `${base}/costing`],
              ['Quotation page', `${base}/quotation/${q.id}`],
              ['PDF', `/api/quotation-pdf/${q.id}`],
            ]}
          />
          {data.earlier_quotations.length > 0 && (
            <div className="mt-3">
              <p className="text-sm text-white/60">Earlier versions</p>
              <Links
                items={data.earlier_quotations.map((old) => [
                  joined(old.number, `version ${old.version}`, money(old.total)),
                  `${base}/quotation/${old.id}`,
                ])}
              />
            </div>
          )}
        </Fold>
      )}

      {report && survey && (
        <Fold
          title="Report"
          summary={joined(REPORT[report.status] ?? report.status, report.sent_at ? `Sent ${dayMonth(report.sent_at)}` : 'Not sent')}
        >
          <Facts
            rows={[
              ['Status', REPORT[report.status] ?? report.status],
              ['Sent', report.sent_at ? dayMonth(report.sent_at) : 'Not sent'],
              [
                'Viewed',
                report.first_viewed_at
                  ? `${report.view_count} ${plural(report.view_count, 'time', 'times')}, first on ${dayMonth(report.first_viewed_at)}`
                  : report.sent_at && 'Not yet',
              ],
            ]}
          />
          <Links items={[['Edit report', `${base}/report`], ['Customer preview', `/report/${report.id}?preview=1`]]} />
        </Fold>
      )}

      {payments.length > 0 && (
        <Fold title="Payments" summary={joined(paid ? `${paid} paid` : null, unpaid ? `${unpaid} not paid` : null) || 'Nothing owed'}>
          <ul className="space-y-2 text-sm">
            {payments.map((p) => (
              <li key={p.id} className="flex flex-wrap items-baseline gap-x-3">
                <span className="text-white">{TYPE[p.type]}</span>
                <span className="tabular-nums text-white">{money(p.amount)}</span>
                <span className="text-white/60">
                  {joined(PAYMENT[p.status] ?? p.status, p.method && METHOD[p.method], p.paid_at && dayMonth(p.paid_at))}
                </span>
              </li>
            ))}
          </ul>
        </Fold>
      )}

      {survey && (job.status === 'won' || job.status === 'closed') && (
        <Fold title="After the job is won" summary="Handover and operations">
          <Links items={[['Handover', `${base}/handover`], ['Operations', `${base}/operations`]]} />
        </Fold>
      )}

      {history.length > 0 && (
        <Fold title="History" summary={`${humanizeActivityTitle(history[0].title)}, ${dayMonth(history[0].created_at)}`}>
          <ul className="space-y-3 text-sm">
            {history.map((h) => (
              <li key={h.id}>
                <p className="break-words text-white">{humanizeActivityTitle(h.title)}</p>
                <p className="text-white/60">{joined(h.who ?? 'Automatic', dayMonth(h.created_at))}</p>
              </li>
            ))}
          </ul>
        </Fold>
      )}
    </div>
  )
}
