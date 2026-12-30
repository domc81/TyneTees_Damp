import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { loadJobPage } from '@/lib/job-page'
import { getCaller, officeDb } from '@/lib/office-db'

export const dynamic = 'force-dynamic'

export async function GET(_request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const db = officeDb()
    const caller = await getCaller(db, ['admin', 'office'])
    if ('error' in caller) return NextResponse.json({ error: caller.error }, { status: caller.status })
    if (!z.string().uuid().safeParse(params.id).success) {
      return NextResponse.json({ error: 'Invalid job' }, { status: 400 })
    }

    const data = await loadJobPage(db, params.id, new Date())
    if (!data) return NextResponse.json({ error: 'Job not found' }, { status: 404 })
    return NextResponse.json(data)
  } catch (err) {
    console.error('[job] Failed:', err)
    return NextResponse.json({ error: 'The job could not be loaded' }, { status: 500 })
  }
}
