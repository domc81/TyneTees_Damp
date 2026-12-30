import { NextResponse } from 'next/server'
import { getCaller, officeDb } from '@/lib/office-db'
import { loadToday } from '@/lib/today'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const db = officeDb()
    const caller = await getCaller(db, ['admin', 'office', 'surveyor'])
    if ('error' in caller) return NextResponse.json({ error: caller.error }, { status: caller.status })
    return NextResponse.json(await loadToday(db, caller.profile, new Date()))
  } catch (err) {
    console.error('[today] Failed:', err)
    return NextResponse.json({ error: 'The list could not be loaded' }, { status: 500 })
  }
}
