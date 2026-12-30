import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { getCaller, officeDb } from '@/lib/office-db'
import { cleanQuery, MIN_QUERY, toSearchResult, type SearchRow } from '@/lib/job-search'

export const dynamic = 'force-dynamic'

const Query = z.string().max(500).transform(cleanQuery)

const reply = (body: unknown, status = 200) =>
  NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } })

export async function GET(request: NextRequest) {
  try {
    const db = officeDb()
    const caller = await getCaller(db, ['admin', 'office', 'surveyor'])
    if ('error' in caller) return reply({ error: caller.error }, caller.status)

    const parsed = Query.safeParse(request.nextUrl.searchParams.get('q'))
    if (!parsed.success) return reply({ error: 'Invalid request' }, 400)
    if (parsed.data.length < MIN_QUERY) return reply({ results: [] })

    const { id, role } = caller.profile
    const { data, error } = await db.rpc('search_jobs', {
      p_query: parsed.data,
      // From the session only: a surveyor must never widen their own search.
      p_surveyor: role === 'surveyor' ? id : null,
    })
    if (error) throw new Error(error.message)

    return reply({ results: (data as SearchRow[]).map((row) => toSearchResult(row, role)) })
  } catch (err) {
    console.error('[search] Failed:', err)
    return reply({ error: 'Search did not work' }, 500)
  }
}
