// "Send reminder" pressed by a person. Works whether or not automatic chasing is on.

import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { getCaller, officeDb } from '@/lib/office-db'
import { loadReminderSubjects, sendReminder } from '@/lib/quote-chaser'
import { manualReminderKey, remindedToday, reminderBlocker } from '@/lib/quote-reminder-rules'

export const dynamic = 'force-dynamic'

export async function POST(_request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const db = officeDb()
    const caller = await getCaller(db, ['admin', 'office'])
    if ('error' in caller) return NextResponse.json({ error: caller.error }, { status: caller.status })
    if (!z.string().uuid().safeParse(params.id).success) {
      return NextResponse.json({ error: 'Invalid job' }, { status: 400 })
    }

    const { data: enquiry, error } = await db
      .from('enquiries')
      .select('id, status')
      .eq('id', params.id)
      .maybeSingle()
    if (error) throw new Error(error.message)
    if (!enquiry) return NextResponse.json({ error: 'Job not found' }, { status: 404 })

    const now = new Date()
    const [subject] = await loadReminderSubjects(db, [enquiry])
    const blocker = !subject
      ? 'This job has no quote to remind about.'
      : (reminderBlocker(subject, now) ??
        (remindedToday(subject.reminders, now) ? 'A reminder has already gone to this customer today.' : null))
    if (blocker) return NextResponse.json({ error: blocker }, { status: 409 })

    const result = await sendReminder(db, subject.quotation.id, manualReminderKey(now), caller.profile.id, now)
    if (result.outcome === 'skipped') return NextResponse.json({ error: result.reason }, { status: 409 })
    if (result.outcome === 'failed') return NextResponse.json({ error: result.reason }, { status: 502 })
    return NextResponse.json({ sent_to: result.sentTo })
  } catch (err) {
    console.error('[remind] Failed:', err)
    return NextResponse.json({ error: 'The reminder could not be sent' }, { status: 500 })
  }
}
