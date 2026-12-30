import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { getCaller, officeDb } from '@/lib/office-db'
import { snoozeUntil, TASK_KEYS } from '@/lib/today-rules'

export const dynamic = 'force-dynamic'

const Body = z
  .object({
    enquiry_id: z.string().uuid(),
    task_key: z.enum(TASK_KEYS),
    action: z.enum(['snooze', 'dismiss', 'restore']),
    until: z.enum(['tomorrow', 'three_days', 'next_week']).optional(),
  })
  .refine((b) => b.action !== 'snooze' || b.until, { message: 'until is required to snooze' })

export async function POST(request: NextRequest) {
  try {
    const db = officeDb()
    const caller = await getCaller(db, ['admin', 'office'])
    if ('error' in caller) return NextResponse.json({ error: caller.error }, { status: caller.status })

    const parsed = Body.safeParse(await request.json().catch(() => null))
    if (!parsed.success) return NextResponse.json({ error: 'Invalid request' }, { status: 400 })
    const { enquiry_id, task_key, action, until } = parsed.data

    const now = new Date()
    const snoozedUntil = action === 'snooze' ? snoozeUntil(until!, now).toISOString() : null
    const { error } = await db.from('job_task_state').upsert(
      {
        enquiry_id,
        task_key,
        snoozed_until: snoozedUntil,
        dismissed_at: action === 'dismiss' ? now.toISOString() : null,
        updated_by: caller.profile.id,
      },
      { onConflict: 'enquiry_id,task_key' }
    )
    if (error?.code === '23503') return NextResponse.json({ error: 'Job not found' }, { status: 400 })
    if (error) throw new Error(error.message)

    return NextResponse.json({ snoozed_until: snoozedUntil })
  } catch (err) {
    console.error('[today/state] Failed:', err)
    return NextResponse.json({ error: 'That could not be saved' }, { status: 500 })
  }
}
