// Server-only survey operations behind /api/mobile/*. Each takes the service
// client first; callers are responsible for authorisation via requireSurvey.

import { createHash } from 'crypto'
import type { SupabaseClient } from '@supabase/supabase-js'
import { canAccessSurvey, MobileError } from '@/lib/mobile-auth'
import { startDocuments } from '@/lib/auto-documents'
import { isNotificationEnabled } from '@/lib/notification-preferences'
import { notifySurveyCompleted } from '@/lib/notifications-server'
import { autoTransitionEnquiryStatus } from '@/lib/supabase-data'
import {
  applyDerivations,
  CAPTURE_SURVEY_KEYS,
  fromLegacy,
  renderPlanSvg,
  runChecks,
  toLegacy,
  type CaptureV2,
  type LegacySurvey,
} from '@/lib/survey-core'
import { PLAN_BUCKET, planFolder } from '@/lib/survey-plan-storage'
import { deriveSurveyTags } from '@/lib/survey-tags'
import type { UserProfile } from '@/types/database.types'
import type { PhotoStep, SurveyPhoto } from '@/types/survey-photo.types'

const PHOTO_BUCKET = 'survey-photos'
const PAGE = 1000
const CHUNK = 100
const KEY_HISTORY = 20
export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const JOB_COLUMNS =
  'id, enquiry_id, customer_id, surveyor_id, project_number, survey_type, survey_tags, status, survey_completed, ' +
  'capture_source, survey_date, client_name, site_address, site_address_line2, site_city, site_county, ' +
  'site_postcode, reported_problem, reported_problem_override, notes, updated_at'

type Json = Record<string, any>
type SyncMeta = { saved_at: string; keys: string[] }

function check<T>(result: { data: unknown; error: { message: string } | null }, what: string): T {
  if (result.error) throw new Error(`${what} failed: ${result.error.message}`)
  return result.data as T
}

/** All rows of a query, past PostgREST's row cap. The query must have a stable order. */
async function allRows(query: (from: number, to: number) => PromiseLike<any>, what: string): Promise<Json[]> {
  const rows: Json[] = []
  for (let from = 0; ; from += PAGE) {
    const page = check<Json[]>(await query(from, from + PAGE - 1), what)
    rows.push(...page)
    if (page.length < PAGE) return rows
  }
}

function splitCapture(stored: Json | null | undefined): { capture: CaptureV2 | null; sync: SyncMeta | null } {
  if (!stored) return { capture: null, sync: null }
  const { _sync, ...capture } = stored
  return { capture: capture as CaptureV2, sync: (_sync as SyncMeta) ?? null }
}

/** The capture version: photo uploads bump surveys.updated_at, so a native capture has its own. */
const versionOf = (row: Json): string => splitCapture(row.capture_data).sync?.saved_at ?? row.updated_at

const photosOf = (row: Json): SurveyPhoto[] =>
  Array.isArray(row.survey_data?.photos) ? row.survey_data.photos : []

// --- Jobs --------------------------------------------------------------------

async function toJobs(service: SupabaseClient, surveys: Json[]) {
  const customers = new Map<string, Json>()
  const bookings = new Map<string, Json>()
  const customerIds = Array.from(new Set(surveys.map((s) => s.customer_id).filter(Boolean)))
  const surveyIds = surveys.map((s) => s.id)

  for (let i = 0; i < customerIds.length; i += CHUNK) {
    const rows = check<Json[]>(
      await service
        .from('customers')
        .select('id, first_name, last_name, email, phone, mobile')
        .in('id', customerIds.slice(i, i + CHUNK)),
      'Customer read'
    )
    for (const c of rows) customers.set(c.id, c)
  }

  const when = (b: Json) => `${b.booking_date} ${b.start_time}`
  for (let i = 0; i < surveyIds.length; i += CHUNK) {
    const rows = await allRows(
      (from, to) =>
        service
          .from('survey_bookings')
          .select('id, survey_id, booking_date, start_time, end_time, status, notes')
          .in('survey_id', surveyIds.slice(i, i + CHUNK))
          .neq('status', 'cancelled')
          .order('id')
          .range(from, to),
      'Booking read'
    )
    for (const b of rows) {
      const best = bookings.get(b.survey_id)
      if (!best || when(b) > when(best)) bookings.set(b.survey_id, b)
    }
  }

  return surveys.map((s) => {
    const { customer_id, surveyor_id, reported_problem_override, survey_data, capture_data, plan_svg_path, ...job } = s
    const c = customers.get(customer_id)
    const b = bookings.get(s.id)
    return {
      ...job,
      reported_problem: reported_problem_override?.trim() ? reported_problem_override : s.reported_problem,
      customer: c
        ? {
            id: c.id,
            name: [c.first_name, c.last_name].filter(Boolean).join(' '),
            phone: c.phone || c.mobile || null,
            email: c.email ?? null,
          }
        : null,
      booking: b
        ? {
            id: b.id,
            booking_date: b.booking_date,
            start_time: b.start_time,
            end_time: b.end_time,
            status: b.status,
            notes: b.notes,
          }
        : null,
    }
  })
}

export async function listJobs(service: SupabaseClient, profile: UserProfile) {
  const surveys = await allRows((from, to) => {
    let query = service.from('surveys').select(JOB_COLUMNS).order('id').range(from, to)
    if (profile.role !== 'admin') query = query.eq('surveyor_id', profile.id)
    return query
  }, 'Survey list')

  const jobs: Json[] = await toJobs(service, surveys)
  const key = (j: Json) => (j.booking ? `${j.booking.booking_date} ${j.booking.start_time}` : '')
  return jobs.sort((a, b) => key(b).localeCompare(key(a)) || String(b.updated_at).localeCompare(String(a.updated_at)))
}

// --- Single survey -----------------------------------------------------------

/** 404 for a missing survey, 403 for one not assigned to this user. */
export async function requireSurvey(service: SupabaseClient, profile: UserProfile, id: string): Promise<Json> {
  if (!UUID_RE.test(id)) throw new MobileError(404, 'Survey not found')
  const row = check<Json | null>(
    await service
      .from('surveys')
      .select(`${JOB_COLUMNS}, survey_data, capture_data, plan_svg_path`)
      .eq('id', id)
      .maybeSingle(),
    'Survey read'
  )
  if (!row) throw new MobileError(404, 'Survey not found')
  if (!canAccessSurvey(profile, row)) throw new MobileError(403, 'This survey is not assigned to you')
  return row
}

export async function loadSurvey(service: SupabaseClient, row: Json) {
  let { capture } = splitCapture(row.capture_data)
  if (!capture) {
    const rooms = check<Json[]>(
      await service.from('survey_rooms').select('*').eq('survey_id', row.id).order('display_order'),
      'Room read'
    )
    capture = fromLegacy(row.survey_data ?? {}, rooms as any)
  }
  const [survey] = await toJobs(service, [row])
  return {
    survey,
    capture,
    capture_source: row.capture_source ?? null,
    updated_at: versionOf(row),
    photos: photosOf(row),
  }
}

/**
 * Read-modify-write on a surveys row with optimistic concurrency. `mutate`
 * returns the columns to write, or null for no-op; it is re-run on the fresh row
 * whenever someone else wrote in between. Every mobile write to surveys uses this.
 */
export async function updateSurveyRow(
  service: SupabaseClient,
  surveyId: string,
  mutate: (row: Json) => Json | null
): Promise<{ row: Json; patch: Json | null }> {
  for (let attempt = 0; attempt < 8; attempt++) {
    const row = check<Json>(
      await service
        .from('surveys')
        .select('id, updated_at, survey_data, capture_data, capture_source, plan_svg_path, survey_completed, status')
        .eq('id', surveyId)
        .single(),
      'Survey read'
    )
    const patch = mutate(row)
    if (!patch) return { row, patch }
    const written = check<Json[] | null>(
      await service.from('surveys').update(patch).eq('id', surveyId).eq('updated_at', row.updated_at).select('id'),
      'Survey write'
    )
    if (written?.length) return { row, patch }
    await new Promise((r) => setTimeout(r, 20 + Math.random() * 80 * (attempt + 1)))
  }
  throw new Error(`Survey ${surveyId} kept changing; write abandoned`)
}

// --- Rooms -------------------------------------------------------------------

const ROOM_TAKEN = 'A room id in this capture belongs to another survey'

async function assertRoomsNotElsewhere(service: SupabaseClient, surveyId: string, ids: string[]) {
  for (let i = 0; i < ids.length; i += CHUNK) {
    const taken = check<Json[]>(
      await service
        .from('survey_rooms')
        .select('id')
        .in('id', ids.slice(i, i + CHUNK))
        .neq('survey_id', surveyId)
        .limit(1),
      'Room ownership check'
    )
    if (taken.length) throw new MobileError(409, ROOM_TAKEN)
  }
}

async function writeRooms(service: SupabaseClient, surveyId: string, capture: CaptureV2) {
  const rooms = toLegacy(capture).rooms
  const existing = check<Json[]>(
    await service.from('survey_rooms').select('id').eq('survey_id', surveyId),
    'Room read'
  )
  const have = new Set(existing.map((r) => r.id as string))
  const fields = rooms.map((r, i) => ({
    name: r.name,
    floor_level: r.floor_level,
    display_order: i,
    issues_identified: r.issues_identified,
    room_data: r.room_data ?? {},
    findings: r.findings ?? null,
    surveyor_notes: r.surveyor_notes ?? null,
  }))

  const fresh = rooms
    .map((r, i) => ({ id: r.id, survey_id: surveyId, room_type: r.room_type ?? 'other', is_completed: true, ...fields[i] }))
    .filter((r) => !have.has(r.id))
  const inserted = new Set<string>()
  if (fresh.length) {
    // ignoreDuplicates: an upsert by id alone could move another survey's room here.
    const rows = check<Json[] | null>(
      await service.from('survey_rooms').upsert(fresh, { onConflict: 'id', ignoreDuplicates: true }).select('id'),
      'Room insert'
    )
    for (const r of rows ?? []) inserted.add(r.id)
  }

  for (let i = 0; i < rooms.length; i++) {
    const id = rooms[i].id
    if (inserted.has(id)) continue
    const roomType = capture.rooms[i].room_type
    const updated = check<Json[] | null>(
      await service
        .from('survey_rooms')
        .update({ ...fields[i], ...(roomType ? { room_type: roomType } : {}) })
        .eq('id', id)
        .eq('survey_id', surveyId)
        .select('id'),
      'Room update'
    )
    // No row: either taken by another survey, or removed by a newer save (the caller re-syncs).
    if (!updated?.length) await assertRoomsNotElsewhere(service, surveyId, [id])
  }

  const keep = new Set(rooms.map((r) => r.id))
  const stale = Array.from(have).filter((id) => !keep.has(id))
  if (stale.length) {
    check(await service.from('survey_rooms').delete().eq('survey_id', surveyId).in('id', stale), 'Room delete')
  }
}

/** Makes survey_rooms match the stored capture, repeating if another save lands meanwhile. */
async function syncRooms(service: SupabaseClient, surveyId: string) {
  const read = async () =>
    splitCapture(
      check<Json>(
        await service.from('surveys').select('capture_data').eq('id', surveyId).single(),
        'Capture read'
      ).capture_data
    )
  let stored = await read()
  for (let pass = 0; pass < 5 && stored.capture; pass++) {
    await writeRooms(service, surveyId, stored.capture)
    const latest = await read()
    if (latest.sync?.saved_at === stored.sync?.saved_at) return
    stored = latest
  }
}

// --- Save --------------------------------------------------------------------

async function uploadPlan(service: SupabaseClient, path: string, svg: string): Promise<boolean> {
  const { error } = await service.storage
    .from(PLAN_BUCKET)
    .upload(path, Buffer.from(svg), { contentType: 'image/svg+xml', upsert: true })
  if (error) console.error('[mobile] plan upload failed:', error.message)
  return !error
}

/** A report keeps the plan it was generated with, so only unreported surveys lose old files. */
async function removeOldPlan(service: SupabaseClient, surveyId: string, path: string) {
  if (!path.startsWith(`${planFolder(surveyId)}/`)) return
  const { count, error } = await service
    .from('survey_reports')
    .select('id', { count: 'exact', head: true })
    .eq('survey_id', surveyId)
  if (error || count !== 0) return
  const { data } = await service.from('surveys').select('plan_svg_path').eq('id', surveyId).single()
  if (!data || data.plan_svg_path === path) return
  const removed = await service.storage.from(PLAN_BUCKET).remove([path])
  if (removed.error) console.error('[mobile] old plan removal failed:', removed.error.message)
}

export async function saveCapture(
  service: SupabaseClient,
  survey: Json,
  input: CaptureV2,
  { key, ifMatch }: { key?: string | null; ifMatch?: string | null }
) {
  const surveyId: string = survey.id
  const { _sync, ...sent } = input as CaptureV2 & { _sync?: unknown }

  let capture: CaptureV2
  let legacy: LegacySurvey
  try {
    capture = applyDerivations({
      ...sent,
      // Postgres returns UUIDs in lower case; iOS generates them in upper case.
      rooms: sent.rooms.map((r) => ({ ...r, id: r.id.toLowerCase() })),
    }).capture
    legacy = toLegacy(capture)
  } catch (err) {
    console.error('[mobile] capture conversion failed:', err)
    throw new MobileError(400, 'Capture could not be converted')
  }
  await assertRoomsNotElsewhere(service, surveyId, legacy.rooms.map((r) => r.id))

  const isReplay = (row: Json) => !!key && !!splitCapture(row.capture_data).sync?.keys?.includes(key)

  let svg = ''
  let planPath: string | null = null
  let uploaded = false
  if (!isReplay(survey)) {
    try {
      svg = renderPlanSvg(capture, { variant: 'customer' })
      const path = `${planFolder(surveyId)}/${createHash('sha256').update(svg).digest('hex').slice(0, 16)}.svg`
      if (path === survey.plan_svg_path) planPath = path
      else if (await uploadPlan(service, path, svg)) {
        planPath = path
        uploaded = true
      }
    } catch (err) {
      console.error('[mobile] plan render failed:', err)
    }
  }

  let savedAt = ''
  const { row, patch } = await updateSurveyRow(service, surveyId, (current) => {
    if (isReplay(current)) return null
    const version = versionOf(current)
    if (ifMatch && ifMatch !== version) {
      throw new MobileError(409, 'This survey has changed since you loaded it', { updated_at: version })
    }
    const previous = splitCapture(current.capture_data).sync
    const after = previous ? Date.parse(previous.saved_at) + 1 : 0
    savedAt = new Date(Math.max(Date.now(), after)).toISOString()
    const keys = [...(previous?.keys ?? []), ...(key ? [key] : [])].slice(-KEY_HISTORY)

    const surveyData: Json = { ...(current.survey_data ?? {}) }
    const next = legacy.survey_data as unknown as Json
    for (const k of CAPTURE_SURVEY_KEYS) {
      if (next[k] === undefined) delete surveyData[k]
      else surveyData[k] = next[k]
    }

    return {
      capture_data: { ...capture, _sync: { saved_at: savedAt, keys } },
      capture_source: 'native',
      survey_data: surveyData,
      survey_tags: deriveSurveyTags(
        surveyData as any,
        legacy.rooms.map((r) => ({ ...r, survey_id: surveyId }))
      ),
      ...(planPath ? { plan_svg_path: planPath } : {}),
    }
  })

  if (patch && planPath && row.plan_svg_path !== planPath) {
    // Skipped above because the path looked current; a concurrent save may have removed the file.
    if (!uploaded) await uploadPlan(service, planPath, svg)
    if (row.plan_svg_path) await removeOldPlan(service, surveyId, row.plan_svg_path)
  }

  await syncRooms(service, surveyId)

  const stored = patch ? capture : (splitCapture(row.capture_data).capture as CaptureV2)
  return {
    updated_at: patch ? savedAt : versionOf(row),
    capture: stored,
    rooms: stored.rooms.map((r) => ({ id: r.id, name: r.name })),
    replayed: !patch,
    plan_svg_path: (patch?.plan_svg_path ?? row.plan_svg_path ?? null) as string | null,
  }
}

// --- Photos ------------------------------------------------------------------

export type NewPhoto = Omit<
  SurveyPhoto,
  'survey_id' | 'storage_path' | 'file_name' | 'file_size' | 'mime_type' | 'created_at'
>

const STEP_CONFLICT = 'A photo with this id already exists in a different step'

// Re-annotation replaces the object at the same public URL, so caches must expire quickly.
const PHOTO_CACHE_SECONDS = '60'
const PHOTO_ID_RE = /^[A-Za-z0-9_-]{8,80}$/
const PHOTO_STEPS: PhotoStep[] = ['site_details', 'external_inspection', 'room_inspection']
/** The un-annotated copy sits beside the photo. It has no metadata row. */
const originalPath = (path: string) => path.replace(/\.jpe?g$/i, '.orig.jpg')

type StoredPhoto = SurveyPhoto & { updated_at?: string }

function assertSameStep(photo: SurveyPhoto | undefined, step: PhotoStep) {
  if (photo && photo.step !== step) throw new MobileError(409, STEP_CONFLICT)
}

async function storePhoto(service: SupabaseClient, path: string, file: Buffer) {
  const { error } = await service.storage
    .from(PHOTO_BUCKET)
    .upload(path, file, { contentType: 'image/jpeg', cacheControl: PHOTO_CACHE_SECONDS, upsert: true })
  if (error) {
    console.error('[mobile] photo upload failed:', error.message)
    throw new MobileError(502, 'Photo upload failed', { retryable: true })
  }
}

export async function storeOriginal(
  service: SupabaseClient,
  survey: Json,
  { id, step }: { id: string; step: PhotoStep },
  file: Buffer
) {
  assertSameStep(photosOf(survey).find((p) => p.id === id), step)
  const path = originalPath(`${survey.id}/${step}/${id}.jpg`)
  await storePhoto(service, path, file)
  return { original_path: path }
}

export async function appendPhoto(service: SupabaseClient, survey: Json, photo: NewPhoto, file: Buffer) {
  assertSameStep(photosOf(survey).find((p) => p.id === photo.id), photo.step)

  const path = `${survey.id}/${photo.step}/${photo.id}.jpg`
  await storePhoto(service, path, file)

  const row: SurveyPhoto = {
    ...photo,
    survey_id: survey.id,
    storage_path: path,
    file_name: `${photo.id}.jpg`,
    file_size: file.length,
    mime_type: 'image/jpeg',
    created_at: new Date().toISOString(),
  }
  let existing: StoredPhoto | undefined
  await updateSurveyRow(service, survey.id, (current) => {
    const photos = photosOf(current)
    const found: StoredPhoto | undefined = photos.find((p) => p.id === photo.id)
    assertSameStep(found, photo.step)
    if (!found) {
      existing = undefined
      return { survey_data: { ...(current.survey_data ?? {}), photos: [...photos, row] } }
    }
    // A re-upload replaced the file: keep the first metadata, record the new content.
    const replaced: StoredPhoto = {
      ...found,
      file_size: file.length,
      width: photo.width,
      height: photo.height,
      updated_at: new Date().toISOString(),
    }
    existing = replaced
    return {
      survey_data: { ...(current.survey_data ?? {}), photos: photos.map((p) => (p.id === photo.id ? replaced : p)) },
    }
  })
  return { photo: existing ?? row, duplicate: !!existing }
}

export async function updatePhoto(
  service: SupabaseClient,
  survey: Json,
  photoId: string,
  changes: Partial<Pick<SurveyPhoto, 'description' | 'visibility' | 'category'>>
) {
  let photo: SurveyPhoto | undefined
  await updateSurveyRow(service, survey.id, (current) => {
    const photos = photosOf(current)
    const found = photos.find((p) => p.id === photoId)
    if (!found) throw new MobileError(404, 'Photo not found')
    photo = { ...found, ...changes }
    if (!Object.keys(changes).length) return null
    return {
      survey_data: { ...(current.survey_data ?? {}), photos: photos.map((p) => (p.id === photoId ? photo : p)) },
    }
  })
  return { photo }
}

async function removeObjects(service: SupabaseClient, paths: string[]) {
  const { error } = await service.storage.from(PHOTO_BUCKET).remove(paths)
  if (error) {
    console.error('[mobile] photo removal failed:', error.message)
    throw new MobileError(502, 'Photo removal failed', { retryable: true })
  }
}

export async function removePhoto(service: SupabaseClient, survey: Json, photoId: string) {
  const photo = photosOf(survey).find((p) => p.id === photoId)
  if (!photo) {
    // An original can exist without a row if the main upload never arrived.
    if (PHOTO_ID_RE.test(photoId)) {
      await removeObjects(service, PHOTO_STEPS.map((step) => `${survey.id}/${step}/${photoId}.orig.jpg`))
    }
    return { deleted: false }
  }
  const path = photo.storage_path
  if (!path?.startsWith(`${survey.id}/`) || path.split('/').includes('..')) {
    throw new MobileError(400, 'Photo is not stored under this survey')
  }
  // Storage first: an empty metadata list is rebuilt from whatever files remain.
  await removeObjects(service, Array.from(new Set([path, originalPath(path)])))
  await updateSurveyRow(service, survey.id, (current) => {
    const photos = photosOf(current)
    const kept = photos.filter((p) => p.id !== photoId)
    if (kept.length === photos.length) return null
    return { survey_data: { ...(current.survey_data ?? {}), photos: kept } }
  })
  return { deleted: true }
}

// --- Submit ------------------------------------------------------------------

async function isOnHold(service: SupabaseClient, enquiryId: string): Promise<boolean> {
  const row = check<Json | null>(
    await service.from('enquiries').select('status').eq('id', enquiryId).maybeSingle(),
    'Enquiry read'
  )
  return row?.status === 'on_hold'
}

export async function submitSurvey(service: SupabaseClient, survey: Json, profile: UserProfile) {
  const { capture } = splitCapture(survey.capture_data)
  if (!capture || survey.capture_source !== 'native') {
    throw new MobileError(409, 'Save the survey from the app before submitting')
  }
  const checks = runChecks(applyDerivations(capture).capture, { photos: photosOf(survey) })
  if (checks.some((c) => c.severity === 'block')) {
    throw new MobileError(422, 'The survey is not ready to submit', { checks })
  }

  await syncRooms(service, survey.id)

  const { patch } = await updateSurveyRow(service, survey.id, (current) =>
    current.survey_completed === true
      ? null
      : {
          survey_data: { ...(current.survey_data ?? {}), wizard_completed: true },
          survey_completed: true,
          status: 'completed',
        }
  )

  if (patch) {
    try {
      if (await isNotificationEnabled('survey_completed', 'in_app')) {
        await notifySurveyCompleted({
          id: survey.id,
          project_number: survey.project_number,
          client_name: survey.client_name,
        })
      }
    } catch (err) {
      console.error('[mobile] completion notification failed:', err)
    }
  }

  // Runs on every submit so that a retry heals a failed transition, except that a
  // repeat submit must not pull a lead the office has since put on hold back into the pipeline.
  if (survey.enquiry_id && (patch || !(await isOnHold(service, survey.enquiry_id)))) {
    await autoTransitionEnquiryStatus(survey.enquiry_id, 'survey_complete', profile.id, service)
  }

  // Also on repeat submits, so a retry heals. Not awaited.
  startDocuments(survey.id)

  return { completed: true, already_completed: !patch, warnings: checks.filter((c) => c.severity === 'warn') }
}
