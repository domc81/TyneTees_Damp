// Scheduled task: chases unanswered quotations. CRON_SECRET bearer token.
// The response carries ids only, never names or addresses.

import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { validateCronSecret } from '@/lib/cron-auth'
import { officeDb } from '@/lib/office-db'
import { chaserSettings, findReminderCandidates, sendReminder } from '@/lib/quote-chaser'
import { autoReminderKey } from '@/lib/quote-reminder-rules'

export const dynamic = 'force-dynamic'

export async function POST(request: NextRequest) {
  try {
    if (!validateCronSecret(request)) {
      return NextResponse.json({ error: 'Unauthorised' }, { status: 401 })
    }

    const query = request.nextUrl.searchParams
    const dryRun = query.get('dry_run') === '1'
    const only = query.get('quotation_id')
    // A bad filter must not fall back to "everyone".
    if (only !== null && !z.string().uuid().safeParse(only).success) {
      return NextResponse.json({ error: 'Invalid quotation_id' }, { status: 400 })
    }

    const db = officeDb()
    const now = new Date()
    const { enabled } = await chaserSettings(db)
    let eligible = await findReminderCandidates(db, now)
    if (only !== null) eligible = eligible.filter((c) => c.quotation_id === only.toLowerCase())

    let sent = 0
    let failed = 0
    if (enabled && !dryRun) {
      for (const candidate of eligible) {
        try {
          const result = await sendReminder(db, candidate.quotation_id, autoReminderKey(candidate.step), null, now)
          if (result.outcome === 'sent') sent++
          else if (result.outcome === 'failed') failed++
        } catch (err) {
          failed++
          console.error(`[quote-chasers] Quotation ${candidate.quotation_id} failed:`, err)
        }
      }
    }

    return NextResponse.json({ enabled, dry_run: dryRun, eligible, sent, failed })
  } catch (err) {
    console.error('[quote-chasers] Failed:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
