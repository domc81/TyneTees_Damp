// Gives an unanswered quotation a fresh validity period. No price changes, nothing is sent.

import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { addDays, londonDate } from '@/lib/london-date'
import { getCaller, officeDb } from '@/lib/office-db'
import { isUnansweredQuote } from '@/lib/today-rules'

export const dynamic = 'force-dynamic'

export async function POST(_request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const db = officeDb()
    const caller = await getCaller(db, ['admin', 'office'])
    if ('error' in caller) return NextResponse.json({ error: caller.error }, { status: caller.status })
    if (!z.string().uuid().safeParse(params.id).success) {
      return NextResponse.json({ error: 'Invalid quote' }, { status: 400 })
    }

    const { data: quotation, error } = await db
      .from('quotations')
      .select('id, survey_id, version, status, sent_at, first_viewed_at, valid_until, validity_days, accepted_at, declined_at, responded_at')
      .eq('id', params.id)
      .maybeSingle()
    if (error) throw new Error(error.message)
    if (!quotation) return NextResponse.json({ error: 'Quote not found' }, { status: 404 })

    const { data: latest, error: latestError } = await db
      .from('quotations')
      .select('id')
      .eq('survey_id', quotation.survey_id)
      .order('version', { ascending: false })
      .limit(1)
      .single()
    if (latestError) throw new Error(latestError.message)
    if (latest.id !== quotation.id) {
      return NextResponse.json({ error: 'There is a newer version of this quote.' }, { status: 409 })
    }
    if (!isUnansweredQuote(quotation)) {
      return NextResponse.json({ error: 'Only a sent quote with no answer can be extended.' }, { status: 409 })
    }

    const validUntil = addDays(londonDate(new Date()), quotation.validity_days)
    // Filters repeat the check in case the customer answers in between.
    const { data: updated, error: updateError } = await db
      .from('quotations')
      .update({ valid_until: validUntil })
      .eq('id', quotation.id)
      .in('status', ['sent', 'viewed'])
      .is('responded_at', null)
      .select('valid_until')
    if (updateError) throw new Error(updateError.message)
    if (!updated?.length) {
      return NextResponse.json({ error: 'The customer has just answered this quote.' }, { status: 409 })
    }
    return NextResponse.json({ valid_until: updated[0].valid_until })
  } catch (err) {
    console.error('[quotations/extend] Failed:', err)
    return NextResponse.json({ error: 'The quote could not be extended' }, { status: 500 })
  }
}
