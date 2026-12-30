// Drafts the quotation and report for a submitted survey. Never sends or publishes.
// Server only.

import { createHash } from 'crypto'
import type { SupabaseClient } from '@supabase/supabase-js'
import { computeCosting, CostingError, recordingClient } from '@/lib/server-costing'
import { createQuotation, refreshDraftQuotation } from '@/lib/quotation-create'
import { generateReport, regenerateReport } from '@/lib/report-generator'
import { generateNarrative } from '@/lib/report-narrative'

type Db = SupabaseClient<any, any, any>

export interface DocumentsResult {
  status: 'running' | 'ready' | 'failed' | 'not_submitted'
  error?: string
}

interface DocumentsRow {
  survey_id: string
  status: 'running' | 'ready' | 'failed'
  started_at: string
  error: string | null
  quotation_id: string | null
  report_id: string | null
  input_hash: string | null
  report_hash: string | null
}

export const STALE_MS = 10 * 60 * 1000

function ok<T>(r: { data: T; error: { message: string } | null }): T {
  if (r.error) throw new Error(r.error.message)
  return r.data
}

const stable = (v: unknown): string =>
  Array.isArray(v)
    ? `[${v.map(stable).join(',')}]`
    : v && typeof v === 'object'
      ? `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${stable((v as Record<string, unknown>)[k])}`).join(',')}}`
      : JSON.stringify(v ?? null)

export async function surveyInputHash(db: Db, surveyId: string): Promise<string> {
  const survey = ok(await db.from('surveys').select('survey_data').eq('id', surveyId).single()) as any
  const rooms = ok(
    await db
      .from('survey_rooms')
      .select('name, issues_identified, room_data')
      .eq('survey_id', surveyId)
      .order('display_order')
      .order('id')
  ) as any[]
  const input = [
    survey.survey_data,
    rooms.map((r) => [r.issues_identified, r.room_data, r.name]),
  ]
  return createHash('sha256').update(stable(input)).digest('hex')
}

const readRow = async (db: Db, surveyId: string) =>
  ok(await db.from('survey_documents').select('*').eq('survey_id', surveyId).maybeSingle()) as DocumentsRow | null

const latestQuotation = async (db: Db, surveyId: string) =>
  (ok(
    await db.from('quotations').select('id, status, sent_at').eq('survey_id', surveyId).order('version', { ascending: false }).limit(1)
  ) as { id: string; status: string; sent_at: string | null }[])[0]

const latestReport = async (db: Db, surveyId: string) =>
  (ok(
    await db.from('survey_reports').select('id, sent_at').eq('survey_id', surveyId).order('created_at', { ascending: false }).limit(1)
  ) as { id: string; sent_at: string | null }[])[0]

const running = (row: DocumentsRow | null) =>
  row?.status === 'running' && Date.now() - Date.parse(row.started_at) < STALE_MS

/**
 * Take the survey_documents row, or return null if someone else has it. `seen` is the
 * row the caller decided from: the update only applies if nobody has claimed since.
 */
async function claim(db: Db, surveyId: string, seen: DocumentsRow | null): Promise<DocumentsRow | null> {
  const fresh = { status: 'running', started_at: new Date().toISOString(), finished_at: null, error: null }
  if (!seen) {
    const { data, error } = await db.from('survey_documents').insert({ survey_id: surveyId, ...fresh }).select('*').single()
    if (error?.code === '23505') return null
    if (error) throw new Error(error.message)
    return data as DocumentsRow
  }
  const rows = ok(
    await db
      .from('survey_documents')
      .update(fresh)
      .eq('survey_id', surveyId)
      .eq('status', seen.status)
      .eq('started_at', seen.started_at)
      .select('*')
  ) as DocumentsRow[]
  return rows[0] ?? null
}

/** Write to the row only while this run still holds it. */
async function record(db: Db, mine: DocumentsRow, patch: Record<string, unknown>) {
  ok(await db.from('survey_documents').update(patch).eq('survey_id', mine.survey_id).eq('started_at', mine.started_at))
}

async function fail(db: Db, mine: DocumentsRow, err: unknown, fallback: string): Promise<DocumentsResult> {
  const error = err instanceof CostingError ? err.message : fallback
  console.error(`[documents] ${mine.survey_id}:`, err instanceof Error ? err.message : err)
  await record(db, mine, { status: 'failed', error, finished_at: new Date().toISOString() })
  return { status: 'failed', error }
}

async function finish(db: Db, mine: DocumentsRow, patch: Record<string, unknown> = {}): Promise<DocumentsResult> {
  await record(db, mine, { ...patch, status: 'ready', finished_at: new Date().toISOString() })
  return { status: 'ready' }
}

/** A report client that will not save a report once any of its data failed to load. */
function reportClient() {
  return recordingClient({
    // A survey type with no default template is normal
    ignore: (url, status) => status === 406 && url.includes('/report_templates'),
    blockWrites: '/survey_reports',
  }).db
}

async function draftQuotation(db: Db, mine: DocumentsRow, hash: string) {
  const existing = await latestQuotation(db, mine.survey_id)
  if (!existing) {
    const { totals } = await computeCosting(mine.survey_id)
    const created = await createQuotation(db, mine.survey_id, totals.payload)
    // Recorded at once so a later failure cannot orphan it
    await record(db, mine, { quotation_id: created.quotationId, input_hash: hash })
    return
  }
  // Only ever touch the draft this module made
  if (existing.id !== mine.quotation_id || existing.status !== 'draft' || existing.sent_at) return
  if (mine.input_hash === hash) return
  const { totals } = await computeCosting(mine.survey_id)
  if (await refreshDraftQuotation(db, existing.id, totals.payload)) {
    await record(db, mine, { input_hash: hash })
  }
}

export async function ensureDocuments(surveyId: string): Promise<DocumentsResult> {
  const { db } = recordingClient()
  const survey = ok(await db.from('surveys').select('survey_completed').eq('id', surveyId).maybeSingle()) as
    | { survey_completed: boolean | null }
    | null
  if (survey?.survey_completed !== true) {
    return { status: 'not_submitted', error: 'This survey has not been submitted yet.' }
  }

  const hash = await surveyInputHash(db, surveyId)
  const seen = await readRow(db, surveyId)
  if (seen) {
    if (running(seen)) return { status: 'running' }
    if (seen.status === 'ready' && seen.input_hash === hash) {
      if ((await latestQuotation(db, surveyId)) && (await latestReport(db, surveyId))) return { status: 'ready' }
    }
  }
  const mine = await claim(db, surveyId, seen)
  if (!mine) {
    const now = await readRow(db, surveyId)
    return { status: now?.status ?? 'running', error: now?.error ?? undefined }
  }

  try {
    await draftQuotation(db, mine, hash)
  } catch (err) {
    return fail(db, mine, err, 'The draft quote could not be made. Try again.')
  }

  try {
    const report = await latestReport(db, surveyId)
    if (report) return await finish(db, mine, { report_id: report.id })
    const created = await generateReport(surveyId, reportClient(), { narrate: generateNarrative })
    return await finish(db, mine, { report_id: created.id, report_hash: hash })
  } catch (err) {
    return fail(db, mine, err, 'The report could not be written. Try again.')
  }
}

/** Rebuild the latest report in place. Refused once it has been sent. */
export async function rebuildReport(surveyId: string): Promise<DocumentsResult> {
  const { db } = recordingClient()
  const report = await latestReport(db, surveyId)
  if (!report) return { status: 'failed', error: 'There is no report to rebuild yet.' }
  if (report.sent_at) {
    return { status: 'failed', error: 'This report has already been sent, so it cannot be rebuilt.' }
  }

  const seen = await readRow(db, surveyId)
  if (running(seen)) return { status: 'running' }
  const mine = await claim(db, surveyId, seen)
  if (!mine) return { status: 'running' }

  try {
    const hash = await surveyInputHash(db, surveyId)
    await regenerateReport(report.id, reportClient(), { narrate: generateNarrative })
    return await finish(db, mine, { report_id: report.id, report_hash: hash })
  } catch (err) {
    return fail(db, mine, err, 'The report could not be rebuilt. Try again.')
  }
}

export async function autoDocumentsEnabled(): Promise<boolean> {
  const { db } = recordingClient()
  const row = ok(await db.from('platform_settings').select('value').eq('key', 'auto_documents_enabled').maybeSingle()) as
    | { value: string }
    | null
  return !!row && JSON.parse(row.value) === true
}

/** Fire and forget, for the automatic path. */
export function startDocuments(surveyId: string): void {
  autoDocumentsEnabled()
    .then(async (enabled) => {
      if (enabled) await ensureDocuments(surveyId)
    })
    .catch((err) => console.error(`[documents] ${surveyId}:`, err instanceof Error ? err.message : err))
}
