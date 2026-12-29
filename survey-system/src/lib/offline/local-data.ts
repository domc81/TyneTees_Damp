// =============================================================================
// Offline-aware wizard data API (plan §7).
//
// The wizard reads and writes THROUGH this module instead of calling the
// Supabase data layer directly. Reads are local-first with an online refresh;
// writes go to IndexedDB synchronously (from the user's perspective) and enqueue
// durable ops that the sync engine flushes to the server when online.
// =============================================================================

import { getDB, isOfflineDbAvailable, type LocalSurvey, type LocalPhoto, type SurveyContext } from './db'
import { enqueue } from './outbox'
import { isOnline, timeoutSignal } from './connectivity'
import { requestFlush, fetchCaptureSource } from './sync-engine'
import { getSupabase } from '@/lib/supabase-client'
import { loadWizardData } from '@/lib/survey-wizard-data'
import { loadSurveyPhotos } from '@/lib/survey-photo-service'
import { deriveSurveyTags } from '@/lib/survey-tags'
import type { SurveyWizardData, SurveyRoomRow } from '@/types/survey-wizard.types'
import type { SurveyPhoto } from '@/types/survey-photo.types'
import type { Survey } from '@/lib/supabase-data'

/** Thrown when a survey has no local mirror AND the device is offline. */
export class NotAvailableOfflineError extends Error {
  constructor(public surveyId: string) {
    super('This survey is not available offline')
    this.name = 'NotAvailableOfflineError'
  }
}

export interface WizardLoadResult {
  wizardData: SurveyWizardData
  rooms: SurveyRoomRow[]
  photos: SurveyPhoto[]
  projectNumber: string | null
  enquiryId: string | null
  /** Read-only job context for the wizard header (review pt 10) */
  surveyContext: SurveyContext | null
  /** 'native' means the mobile app owns the survey: show it read-only */
  captureSource: Survey['capture_source']
}

export type { SurveyContext }

/** Join address parts into a display string; null when nothing present. */
function formatAddress(
  parts: Array<string | null | undefined>
): string | null {
  const clean = parts.map((p) => (p ?? '').trim()).filter(Boolean)
  return clean.length ? clean.join('\n') : null
}

const hhmm = (t: string | null | undefined) => (t ? t.slice(0, 5) : null)

const LOAD_TIMEOUT_MS = 8_000

function stripPhotos(data: SurveyWizardData): SurveyWizardData {
  const clone = { ...data } as SurveyWizardData & { photos?: unknown }
  delete clone.photos
  return clone
}

function sortPhotos(photos: SurveyPhoto[]): SurveyPhoto[] {
  return [...photos].sort(
    (a, b) => new Date(b.taken_at).getTime() - new Date(a.taken_at).getTime()
  )
}

async function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return Promise.race([
    p,
    new Promise<T>((_, reject) => setTimeout(() => reject(new Error('load timed out')), ms)),
  ])
}

/** Does this survey have a local mirror (i.e. is it usable offline)? */
export async function hasLocalMirror(surveyId: string): Promise<boolean> {
  if (!isOfflineDbAvailable()) return false
  try {
    return !!(await getDB().surveys.get(surveyId))
  } catch {
    return false
  }
}

export async function hasPendingOps(surveyId: string): Promise<boolean> {
  if (!isOfflineDbAvailable()) return false
  const db = getDB()
  const n = await db.outbox
    .where('surveyId')
    .equals(surveyId)
    .and((o) => o.status === 'pending')
    .count()
  return n > 0
}

/** Photo registry rows for a survey → SurveyPhoto[] (pending + synced). */
async function readLocalPhotos(surveyId: string): Promise<SurveyPhoto[]> {
  const db = getDB()
  const rows = await db.photos.where('surveyId').equals(surveyId).toArray()
  return sortPhotos(rows.map((r) => r.meta))
}

/** Replace the survey's SYNCED photo registry rows; pending rows always win.
 *  Transaction-safe standalone AND when nested in an outer photos-scoped tx. */
export async function writeSyncedPhotos(surveyId: string, photos: SurveyPhoto[]): Promise<void> {
  const db = getDB()
  await db.transaction('rw', db.photos, async () => {
    const existing = await db.photos.where('surveyId').equals(surveyId).toArray()
    const pendingIds = new Set(
      existing.filter((p) => p.syncState === 'pending').map((p) => p.photoId)
    )
    const syncedToDelete = existing
      .filter((p) => p.syncState === 'synced')
      .map((p) => p.photoId)
    await db.photos.bulkDelete(syncedToDelete)
    const rows: LocalPhoto[] = photos
      .filter((p) => !pendingIds.has(p.id))
      .map((p) => ({ photoId: p.id, surveyId, meta: p, syncState: 'synced', blobKey: null }))
    if (rows.length) await db.photos.bulkPut(rows)
  })
}

async function fromMirror(mirror: LocalSurvey): Promise<WizardLoadResult> {
  return {
    wizardData: mirror.wizardData,
    rooms: mirror.rooms,
    photos: await readLocalPhotos(mirror.surveyId),
    projectNumber: mirror.projectNumber,
    enquiryId: mirror.enquiryId,
    surveyContext: mirror.surveyContext ?? null,
    captureSource: mirror.captureSource ?? null,
  }
}

/** Strict server fetch — throws (never returns blank defaults) so the caller
 *  can fall back to the mirror on any failure. */
async function fetchFromServer(surveyId: string): Promise<{
  wizardData: SurveyWizardData
  rooms: SurveyRoomRow[]
  photos: SurveyPhoto[]
  projectNumber: string | null
  enquiryId: string | null
  surveyCompleted: boolean
  surveyContext: SurveyContext | null
  captureSource: Survey['capture_source']
}> {
  const supabase = getSupabase()
  if (!supabase) throw new Error('Supabase client not available')

  // Canary query: confirms reachability + fetches the meta the mirror needs,
  // including the read-only header context (review pt 10). The customer join
  // supplies the correspondence address for the landlord/agent case.
  const { data: row, error } = await supabase
    .from('surveys')
    .select(
      'project_number, enquiry_id, survey_completed, client_name, notes, capture_source, ' +
      'reported_problem, reported_problem_override, ' +
      'site_address, site_address_line2, site_city, site_county, site_postcode, ' +
      'customer:customers(address_line1, address_line2, city, county, postcode)'
    )
    .eq('id', surveyId)
    .abortSignal(timeoutSignal(LOAD_TIMEOUT_MS))
    .single()
  if (error) throw new Error(`survey meta fetch failed: ${error.message}`)

  const meta = row as unknown as {
    project_number: string | null
    enquiry_id: string | null
    survey_completed: boolean
    client_name: string | null
    notes: string | null
    capture_source: Survey['capture_source']
    reported_problem: string | null
    reported_problem_override: string | null
    site_address: string | null
    site_address_line2: string | null
    site_city: string | null
    site_county: string | null
    site_postcode: string | null
    customer: {
      address_line1: string | null
      address_line2: string | null
      city: string | null
      county: string | null
      postcode: string | null
    } | null
  }

  // Booking context is best-effort — a failed booking lookup must never block
  // the wizard load.
  let booking: {
    booking_date: string
    start_time: string
    end_time: string
    notes?: string | null
    surveyor_name?: string
  } | null = null
  try {
    const { getBookingBySurveyId } = await import('@/lib/calendar-data')
    booking = await getBookingBySurveyId(surveyId)
  } catch {
    booking = null
  }

  const siteAddress = formatAddress([
    meta.site_address,
    meta.site_address_line2,
    meta.site_city,
    meta.site_county,
    meta.site_postcode,
  ])
  const correspondenceRaw = meta.customer
    ? formatAddress([
        meta.customer.address_line1,
        meta.customer.address_line2,
        meta.customer.city,
        meta.customer.county,
        meta.customer.postcode,
      ])
    : null
  // Only surface the correspondence address when it genuinely differs from the
  // site address (auto-created customers copy the site address verbatim).
  const normalise = (a: string | null) =>
    (a ?? '').toLowerCase().replace(/[\s,]+/g, ' ').trim()
  const correspondenceAddress =
    correspondenceRaw && normalise(correspondenceRaw) !== normalise(siteAddress)
      ? correspondenceRaw
      : null

  const surveyContext: SurveyContext = {
    clientName: meta.client_name ?? null,
    siteAddress,
    correspondenceAddress,
    reportedProblem: meta.reported_problem_override || meta.reported_problem || null,
    bookingDate: booking?.booking_date ?? null,
    bookingStart: hhmm(booking?.start_time),
    bookingEnd: hhmm(booking?.end_time),
    surveyorName: booking?.surveyor_name ?? null,
    bookingNotes: booking?.notes ?? null,
    surveyNotes: meta.notes ?? null,
  }

  const { wizardData, rooms } = await loadWizardData(surveyId)
  const photos = await loadSurveyPhotos(surveyId)

  return {
    wizardData,
    rooms,
    photos,
    projectNumber: meta.project_number ?? null,
    enquiryId: meta.enquiry_id ?? null,
    surveyCompleted: !!meta.survey_completed,
    surveyContext,
    captureSource: meta.capture_source ?? null,
  }
}

async function upsertMirrorFromServer(
  surveyId: string,
  fresh: Awaited<ReturnType<typeof fetchFromServer>>
): Promise<void> {
  const db = getDB()
  await db.transaction('rw', db.surveys, db.photos, async () => {
    const existing = await db.surveys.get(surveyId)
    // Never clobber local-ahead state (belt-and-braces; read path guards too).
    if (existing && existing.localUpdatedAt > existing.mirroredAt) return
    const mirror: LocalSurvey = {
      surveyId,
      projectNumber: fresh.projectNumber,
      enquiryId: fresh.enquiryId,
      surveyContext: fresh.surveyContext,
      wizardData: stripPhotos(fresh.wizardData),
      rooms: fresh.rooms,
      surveyCompleted: fresh.surveyCompleted,
      captureSource: fresh.captureSource,
      mirroredAt: Date.now(),
      localUpdatedAt: 0,
    }
    await db.surveys.put(mirror)
    await writeSyncedPhotos(surveyId, fresh.photos)
  })
}

/**
 * Load wizard state local-first:
 *  1. mirror + (pending ops OR local-ahead) → return mirror (server would resurrect stale data)
 *  2. else online → fetch fresh, refresh mirror, return fresh
 *  3. else mirror → return mirror
 *  4. no mirror + offline → throw NotAvailableOfflineError
 */
export async function loadWizardDataLocalFirst(surveyId: string): Promise<WizardLoadResult> {
  if (!isOfflineDbAvailable()) {
    // No IndexedDB (should not happen client-side) — behave like the old path.
    const fresh = await fetchFromServer(surveyId)
    return {
      wizardData: fresh.wizardData,
      rooms: fresh.rooms,
      photos: fresh.photos,
      projectNumber: fresh.projectNumber,
      enquiryId: fresh.enquiryId,
      surveyContext: fresh.surveyContext,
      captureSource: fresh.captureSource,
    }
  }

  const db = getDB()
  const mirror = await db.surveys.get(surveyId)
  const pending = await hasPendingOps(surveyId)

  if (mirror && (pending || mirror.localUpdatedAt > mirror.mirroredAt)) {
    const local = await fromMirror(mirror)
    if (!isOnline()) return local

    let source: Survey['capture_source']
    try {
      source = await withTimeout(fetchCaptureSource(surveyId, 4_000), 4_000)
    } catch {
      return local
    }
    // Flag only: the local edits and outbox are left as they are.
    await db.surveys.update(surveyId, { captureSource: source })
    if (source !== 'native') return { ...local, captureSource: source }

    try {
      const fresh = await withTimeout(fetchFromServer(surveyId), LOAD_TIMEOUT_MS)
      return { ...fresh, wizardData: stripPhotos(fresh.wizardData), photos: sortPhotos(fresh.photos) }
    } catch {
      return { ...local, captureSource: source }
    }
  }

  if (isOnline()) {
    try {
      const fresh = await withTimeout(fetchFromServer(surveyId), LOAD_TIMEOUT_MS)
      await upsertMirrorFromServer(surveyId, fresh)
      return {
        wizardData: stripPhotos(fresh.wizardData),
        rooms: fresh.rooms,
        photos: sortPhotos(fresh.photos),
        projectNumber: fresh.projectNumber,
        enquiryId: fresh.enquiryId,
        surveyContext: fresh.surveyContext,
        captureSource: fresh.captureSource,
      }
    } catch (err) {
      if (mirror) return fromMirror(mirror)
      throw err // genuine online load failure, no mirror to fall back to
    }
  }

  if (mirror) return fromMirror(mirror)
  throw new NotAvailableOfflineError(surveyId)
}

/**
 * Mirror a survey into IndexedDB without opening the wizard (prefetch). Never
 * overwrites local-ahead state (pending ops / localUpdatedAt). Returns the
 * server photos so the caller can warm the image cache, or null if skipped.
 */
export async function prefetchMirror(surveyId: string): Promise<{ photos: SurveyPhoto[] } | null> {
  if (!isOfflineDbAvailable()) return null
  if (await hasPendingOps(surveyId)) return null
  const db = getDB()
  const existing = await db.surveys.get(surveyId)
  if (existing && existing.localUpdatedAt > existing.mirroredAt) return null
  const fresh = await fetchFromServer(surveyId)
  await upsertMirrorFromServer(surveyId, fresh)
  return { photos: fresh.photos }
}

// ─── /surveys list cache ─────────────────────────────────────────────────────
// getSurveys() swallows network errors and returns [] — offline, the surveys
// list page would silently render empty. Cache the last successful load in kv
// (written by the page on load and by prefetch each cycle) so the list stays
// browsable offline. List-only: the mirror above remains the wizard's source.

const SURVEYS_LIST_KV_KEY = 'surveysListCache'

export async function cacheSurveysList(surveys: Survey[]): Promise<void> {
  if (!isOfflineDbAvailable() || surveys.length === 0) return
  try {
    await getDB().kv.put({ key: SURVEYS_LIST_KV_KEY, value: surveys })
  } catch {
    // best-effort — storage pressure etc.
  }
}

export async function readCachedSurveysList(): Promise<Survey[] | null> {
  if (!isOfflineDbAvailable()) return null
  try {
    const row = await getDB().kv.get(SURVEYS_LIST_KV_KEY)
    return (row?.value as Survey[]) ?? null
  } catch {
    return null
  }
}

/**
 * Local write: update mirror + coalesce-enqueue wizard_data / rooms / tags in a
 * single Dexie transaction, then poke the sync engine (no-op when offline).
 */
export async function saveWizardLocal(
  surveyId: string,
  wizardData: SurveyWizardData,
  rooms: SurveyRoomRow[]
): Promise<void> {
  const db = getDB()
  const now = Date.now()
  const strippedWizard = stripPhotos(wizardData)
  const tags = deriveSurveyTags(wizardData, rooms)

  await db.transaction('rw', db.surveys, db.outbox, async () => {
    const existing = await db.surveys.get(surveyId)
    const mirror: LocalSurvey = {
      surveyId,
      projectNumber: existing?.projectNumber ?? null,
      enquiryId: existing?.enquiryId ?? null,
      surveyContext: existing?.surveyContext ?? null,
      wizardData: strippedWizard,
      rooms,
      surveyCompleted: !!wizardData.wizard_completed || existing?.surveyCompleted || false,
      captureSource: existing?.captureSource,
      mirroredAt: existing?.mirroredAt ?? 0,
      localUpdatedAt: now,
    }
    await db.surveys.put(mirror)
    await enqueue({ surveyId, type: 'wizard_data', payload: { wizardData: strippedWizard } })
    await enqueue({ surveyId, type: 'rooms', payload: { rooms } })
    await enqueue({ surveyId, type: 'tags', payload: { tags } })
  })

  requestFlush()
}

/**
 * Enqueue the survey-completion side effects (offline-capable). Deduped so
 * completing twice doesn't double-notify. Uses the mirror's captured enquiryId.
 */
export async function enqueueCompletionOps(surveyId: string, enquiryId: string | null): Promise<void> {
  const db = getDB()
  await db.transaction('rw', db.outbox, async () => {
    const existing = await db.outbox.where('surveyId').equals(surveyId).toArray()
    const hasNotify = existing.some((o) => o.type === 'notify_complete' && o.status === 'pending')
    const hasTransition = existing.some(
      (o) => o.type === 'enquiry_transition' && o.status === 'pending'
    )
    if (enquiryId && !hasTransition) {
      await enqueue({
        surveyId,
        type: 'enquiry_transition',
        payload: { enquiryId, status: 'survey_complete' },
      })
    }
    if (!hasNotify) {
      await enqueue({ surveyId, type: 'notify_complete', payload: { surveyId } })
    }
  })
  requestFlush()
}
