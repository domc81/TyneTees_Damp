import { applyDerivations, type CaptureV2 } from '@core'
import type { Db, Tx } from './db'
import type { Job, MediaKind, Photo, PhotoView, Stroke, Visibility } from './types'
import { createEmitter, stable, type Emitter } from './util'

export const CAPTURE_PUT = 'capture.put'
export const PHOTO_PUT = 'photo.put'
export const PHOTO_ORIGINAL = 'photo.original'
export const PHOTO_PATCH = 'photo.patch'
export const PHOTO_DELETE = 'photo.delete'
export const VOICE_SEND = 'voice.send'

/** Media rows of a removed photo wait (in case of undo); only its delete is sent. */
export const LIVE = `(subject IS NULL OR kind = '${PHOTO_DELETE}'
  OR subject NOT IN (SELECT id FROM photos WHERE deleted_at IS NOT NULL))`

export interface OutboxRow {
  seq: number
  survey_id: string
  kind: string
  key: string
  payload: string
  attempts: number
  next_attempt_at: number
  blocked_reason: string | null
  created_at: number
  subject: string | null
}

export interface PhotoRow {
  id: string
  survey_id: string
  step: string
  category: string
  room_id: string | null
  local_uri: string
  status: string
  description: string
  visibility: Visibility
  original_name: string | null
  storage_path: string | null
  width: number
  height: number
  taken_at: string | null
  strokes: string | null
  sent: number
  meta_dirty: number
  error: string | null
  deleted_at: number | null
  uploaded_at: number | null
}

export type JobEntry = Job & { downloaded: boolean; waiting: boolean; blockedReason: string | null }

export interface SurveyRecord {
  job: Job
  capture: CaptureV2 | null
  photos: PhotoView[]
  downloaded: boolean
}

export interface Blocked {
  surveyId: string
  reason: string
}

export interface RepoDeps {
  db: Db
  now: () => number
  uuid: () => string
  emitter?: Emitter
  mediaUri?: (kind: MediaKind, name: string) => string
  supabaseUrl?: string
}

export async function insertCapturePut(
  tx: Tx,
  surveyId: string,
  capture: CaptureV2,
  key: string,
  now: number,
  notBefore = 0
) {
  await tx.run(
    'INSERT INTO outbox (survey_id, kind, key, payload, next_attempt_at, created_at) VALUES (?, ?, ?, ?, ?, ?)',
    [surveyId, CAPTURE_PUT, key, JSON.stringify({ capture }), notBefore, now]
  )
}

/** Unsent capture only. Photos and voice notes never make a capture stale. */
export async function hasOutbox(tx: Tx, surveyId: string): Promise<boolean> {
  return !!(await tx.first('SELECT 1 AS x FROM outbox WHERE survey_id = ? AND subject IS NULL LIMIT 1', [surveyId]))
}

export async function enqueue(tx: Tx, surveyId: string, kind: string, subject: string, key: string, now: number) {
  await tx.run('INSERT INTO outbox (survey_id, kind, key, payload, subject, created_at) VALUES (?, ?, ?, ?, ?, ?)', [
    surveyId,
    kind,
    key,
    '{}',
    subject,
    now,
  ])
}

/** Unsent work: each capture write, plus each photo or voice note once. */
export async function countPending(tx: Tx): Promise<number> {
  const row = await tx.first<{ n: number }>(
    `SELECT (SELECT COUNT(*) FROM outbox WHERE subject IS NULL) + (SELECT COUNT(*) FROM (
       SELECT subject AS id FROM outbox WHERE subject IS NOT NULL AND ${LIVE}
       UNION SELECT id FROM photos WHERE status <> 'uploaded' AND deleted_at IS NULL)) AS n`
  )
  return row!.n
}

/** The inside of saveCapture, for callers that already hold a transaction. */
export async function saveCaptureTx(
  tx: Tx,
  surveyId: string,
  next: CaptureV2 | ((current: CaptureV2) => CaptureV2),
  { uuid, now }: { uuid: () => string; now: () => number }
): Promise<CaptureV2> {
  const row = await tx.first<{ capture: string | null }>('SELECT capture FROM surveys WHERE id = ?', [surveyId])
  if (!row?.capture) throw new Error('This survey is not downloaded to this device')
  const current = JSON.parse(row.capture) as CaptureV2
  const wanted = typeof next === 'function' ? next(JSON.parse(row.capture)) : next
  const capture = applyDerivations(wanted).capture
  if (stable(capture) === stable(current)) return current

  await tx.run('UPDATE surveys SET capture = ? WHERE id = ?', [JSON.stringify(capture), surveyId])
  // A later edit supersedes a rejected snapshot.
  await tx.run('DELETE FROM outbox WHERE survey_id = ? AND kind = ? AND blocked_reason IS NOT NULL', [
    surveyId,
    CAPTURE_PUT,
  ])
  const last = await tx.first<OutboxRow>(
    'SELECT * FROM outbox WHERE survey_id = ? AND subject IS NULL ORDER BY seq DESC LIMIT 1',
    [surveyId]
  )
  // attempts is raised before a send, so 0 also means "not in flight".
  if (last && last.kind === CAPTURE_PUT && last.attempts === 0) {
    await tx.run('UPDATE outbox SET payload = ? WHERE seq = ?', [JSON.stringify({ capture }), last.seq])
  } else {
    await insertCapturePut(tx, surveyId, capture, uuid(), now())
  }
  return capture
}

export function publicPhotoUrl(supabaseUrl: string, path: string, version?: unknown) {
  const v = version ? `?v=${encodeURIComponent(String(version))}` : ''
  return `${supabaseUrl}/storage/v1/object/public/survey-photos/${path}${v}`
}

export function createRepo({
  db,
  now,
  uuid,
  emitter = createEmitter(),
  mediaUri = (_kind, name) => name,
  supabaseUrl = '',
}: RepoDeps) {
  const serverView = (p: Photo): PhotoView => {
    const text = (v: unknown) => (typeof v === 'string' && v ? v : undefined)
    const path = text(p.storage_path)
    const uri = path ? publicPhotoUrl(supabaseUrl, path, p.updated_at) : ''
    return {
      id: p.id,
      step: p.step,
      category: p.category,
      room_id: text(p.room_id),
      description: text(p.description) ?? '',
      visibility: (text(p.visibility) as Visibility) ?? 'customer',
      uri,
      originalUri: uri,
      width: Number(p.width) || 0,
      height: Number(p.height) || 0,
      taken_at: text(p.taken_at),
      strokes: [],
      status: 'uploaded',
    }
  }

  const localView = (r: PhotoRow, server?: Photo): PhotoView => {
    const uri = r.local_uri
      ? mediaUri('photos', r.local_uri)
      : publicPhotoUrl(supabaseUrl, r.storage_path ?? String(server?.storage_path), server?.updated_at)
    return {
      id: r.id,
      step: r.step,
      category: r.category,
      room_id: r.room_id ?? undefined,
      description: r.description,
      visibility: r.visibility,
      uri,
      originalUri: r.original_name ? mediaUri('photos', r.original_name) : uri,
      width: r.width,
      height: r.height,
      taken_at: r.taken_at ?? undefined,
      strokes: r.strokes ? (JSON.parse(r.strokes) as Stroke[]) : [],
      status: r.status === 'pending' ? 'waiting' : (r.status as PhotoView['status']),
      error: r.error ?? undefined,
    }
  }

  return {
    subscribe: emitter.subscribe,
    changed: emitter.emit,
    pendingCount: () => countPending(db),

    async getJobs(): Promise<JobEntry[]> {
      const rows = await db.all<{ job: string; downloaded: number; waiting: number; reason: string | null }>(
        `SELECT s.job, s.capture IS NOT NULL AS downloaded,
           EXISTS (SELECT 1 FROM outbox WHERE survey_id = s.id AND ${LIVE})
             OR EXISTS (SELECT 1 FROM photos p WHERE p.survey_id = s.id AND p.status <> 'uploaded'
               AND p.deleted_at IS NULL) AS waiting,
           (SELECT blocked_reason FROM outbox WHERE survey_id = s.id AND blocked_reason IS NOT NULL AND ${LIVE}
             ORDER BY subject IS NOT NULL, seq LIMIT 1) AS reason
         FROM surveys s
         ORDER BY s.booking_date IS NULL, s.booking_date, s.start_time, s.id`
      )
      return rows.map((r) => ({
        ...(JSON.parse(r.job) as Job),
        downloaded: !!r.downloaded,
        waiting: !!r.waiting,
        blockedReason: r.reason,
      }))
    },

    async getSurvey(id: string): Promise<SurveyRecord | null> {
      // One transaction so the capture and the photo list belong together.
      return db.transaction(async (tx) => {
        const row = await tx.first<{ job: string; capture: string | null; photos: string | null }>(
          'SELECT job, capture, photos FROM surveys WHERE id = ?',
          [id]
        )
        if (!row) return null
        const server = JSON.parse(row.photos ?? '[]') as Photo[]
        const local = await tx.all<PhotoRow>('SELECT * FROM photos WHERE survey_id = ? ORDER BY rowid', [id])
        const mine = new Map(local.map((p) => [p.id, p]))
        const theirs = new Set(server.map((p) => p.id))
        return {
          job: JSON.parse(row.job) as Job,
          capture: row.capture ? (JSON.parse(row.capture) as CaptureV2) : null,
          photos: [
            ...server.flatMap((p) => {
              const own = mine.get(p.id)
              if (!own) return [serverView(p)]
              return own.deleted_at === null ? [localView(own, p)] : []
            }),
            ...local.filter((p) => !theirs.has(p.id) && p.deleted_at === null).map((p) => localView(p)),
          ],
          downloaded: !!row.capture,
        }
      })
    },

    /** Writes the capture and queues it, atomically. Never touches the network. */
    async saveCapture(
      surveyId: string,
      next: CaptureV2 | ((current: CaptureV2) => CaptureV2)
    ): Promise<CaptureV2> {
      const saved = await db.transaction((tx) => saveCaptureTx(tx, surveyId, next, { uuid, now }))
      emitter.emit()
      return saved
    },

    async syncCounts(): Promise<{ waiting: number; blocked: Blocked[] }> {
      return db.transaction(async (tx) => ({
        waiting: await countPending(tx),
        blocked: await tx.all<Blocked>(
          `SELECT survey_id AS surveyId, MIN(blocked_reason) AS reason FROM outbox
           WHERE blocked_reason IS NOT NULL AND ${LIVE} GROUP BY survey_id`
        ),
      }))
    },
  }
}

export type Repo = ReturnType<typeof createRepo>
