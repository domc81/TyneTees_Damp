import { applyDerivations, type CaptureV2, type CheckItem } from '@core'
import type { Db, Tx } from './db'
import type { Job, MediaKind, Photo, PhotoView, Stroke, Submission, Visibility } from './types'
import { createEmitter, stable, type Emitter } from './util'

export const CAPTURE_PUT = 'capture.put'
export const PHOTO_PUT = 'photo.put'
export const PHOTO_ORIGINAL = 'photo.original'
export const PHOTO_PATCH = 'photo.patch'
export const PHOTO_DELETE = 'photo.delete'
export const VOICE_SEND = 'voice.send'
export const SURVEY_SUBMIT = 'survey.submit'

export const READ_ONLY = 'This survey has been submitted, so it cannot be changed.'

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
  submission: Submission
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

/** Submitted, or waiting to be: the user may no longer change it. */
export async function isReadOnly(tx: Tx, surveyId: string): Promise<boolean> {
  return !!(await tx.first(
    `SELECT 1 AS x FROM surveys s WHERE id = ? AND (json_extract(job, '$.survey_completed')
       OR EXISTS (SELECT 1 FROM outbox o WHERE o.survey_id = s.id AND o.kind = ?))`,
    [surveyId, SURVEY_SUBMIT]
  ))
}

export async function assertEditable(tx: Tx, surveyId: string) {
  if (await isReadOnly(tx, surveyId)) throw new Error(READ_ONLY)
}

/** What must reach the server before this survey can be submitted. */
export async function unsent(tx: Tx, surveyId: string): Promise<Submission['waitingFor']> {
  return (await tx.first<Submission['waitingFor']>(
    `SELECT
       (SELECT COUNT(*) FROM outbox WHERE survey_id = ?1 AND subject IS NULL) AS answers,
       (SELECT COUNT(*) FROM (
          SELECT id FROM photos WHERE survey_id = ?1 AND status <> 'uploaded' AND deleted_at IS NULL
          UNION SELECT subject FROM outbox WHERE survey_id = ?1 AND kind LIKE 'photo.%' AND ${LIVE})) AS photos,
       (SELECT COUNT(*) FROM voice WHERE survey_id = ?1 AND status <> 'empty') AS voice`,
    [surveyId]
  ))!
}

async function stuckReason(tx: Tx, surveyId: string): Promise<string | null> {
  const found = async (sql: string) => !!(await tx.first(sql, [surveyId]))
  if (await found('SELECT 1 AS x FROM outbox WHERE survey_id = ? AND subject IS NULL AND blocked_reason IS NOT NULL')) {
    return 'Your answers could not be sent.'
  }
  if (await found("SELECT 1 AS x FROM photos WHERE survey_id = ? AND status = 'failed' AND deleted_at IS NULL")) {
    return 'A photo could not be sent.'
  }
  if (await found("SELECT 1 AS x FROM voice WHERE survey_id = ? AND status = 'failed'")) {
    return 'A voice note could not be sent.'
  }
  return null
}

/** Also counts as an edit, so it clears an earlier rejection. */
export async function enqueue(tx: Tx, surveyId: string, kind: string, subject: string, key: string, now: number) {
  await tx.run('UPDATE surveys SET submit_checks = NULL WHERE id = ?', [surveyId])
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
       SELECT CASE WHEN kind = '${SURVEY_SUBMIT}' THEN '${SURVEY_SUBMIT}:' || survey_id ELSE subject END AS id
         FROM outbox WHERE subject IS NOT NULL AND ${LIVE}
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

  await tx.run('UPDATE surveys SET capture = ?, submit_checks = NULL WHERE id = ?', [JSON.stringify(capture), surveyId])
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

  /** Outbox rows being sent right now. Memory only: a relaunch has nothing in flight. */
  const inFlight = new Set<number>()

  async function submissionOf(tx: Tx, surveyId: string, job: Job, stored: string | null): Promise<Submission> {
    const waitingFor = await unsent(tx, surveyId)
    const queued = await tx.first<OutboxRow>('SELECT * FROM outbox WHERE survey_id = ? AND kind = ?', [
      surveyId,
      SURVEY_SUBMIT,
    ])
    const checks = JSON.parse(stored ?? '[]') as CheckItem[]
    const base = { waitingFor, checks: [] }
    if (job.survey_completed) return { ...base, state: 'sent' }
    if (!queued) return stored ? { ...base, state: 'rejected', checks } : { ...base, state: 'none' }
    if (inFlight.has(queued.seq)) return { ...base, state: 'sending' }
    const reason = (await stuckReason(tx, surveyId)) ?? queued.blocked_reason
    return reason ? { ...base, state: 'stuck', reason } : { ...base, state: 'waiting' }
  }

  return {
    inFlight,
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
        const row = await tx.first<{
          job: string
          capture: string | null
          photos: string | null
          submit_checks: string | null
        }>(
          'SELECT job, capture, photos, submit_checks FROM surveys WHERE id = ?',
          [id]
        )
        if (!row) return null
        const server = JSON.parse(row.photos ?? '[]') as Photo[]
        const local = await tx.all<PhotoRow>('SELECT * FROM photos WHERE survey_id = ? ORDER BY rowid', [id])
        const mine = new Map(local.map((p) => [p.id, p]))
        const theirs = new Set(server.map((p) => p.id))
        const job = JSON.parse(row.job) as Job
        return {
          job,
          submission: await submissionOf(tx, id, job, row.submit_checks),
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
      const saved = await db.transaction(async (tx) => {
        await assertEditable(tx, surveyId)
        return saveCaptureTx(tx, surveyId, next, { uuid, now })
      })
      emitter.emit()
      return saved
    },

    /** Queues the submit; the sync engine holds it until everything else has gone. */
    async submit(surveyId: string): Promise<void> {
      await db.transaction(async (tx) => {
        const again = await tx.run(
          'UPDATE outbox SET blocked_reason = NULL, next_attempt_at = 0 WHERE survey_id = ? AND kind = ?',
          [surveyId, SURVEY_SUBMIT]
        )
        if (again.changes) return
        const row = await tx.first<{ job: string; capture: string | null }>(
          'SELECT job, capture FROM surveys WHERE id = ?',
          [surveyId]
        )
        if (!row?.capture) throw new Error('This survey is not downloaded to this device')
        const job = JSON.parse(row.job) as Job
        if (job.survey_completed) return
        // The server refuses a submit until the app has saved the capture once.
        if (job.capture_source !== 'native' && !(await hasOutbox(tx, surveyId))) {
          await insertCapturePut(tx, surveyId, JSON.parse(row.capture), uuid(), now())
        }
        await enqueue(tx, surveyId, SURVEY_SUBMIT, 'submit', uuid(), now())
      })
      emitter.emit()
    },

    /** False if there is nothing left to take back. */
    async withdraw(surveyId: string): Promise<boolean> {
      const withdrawn = await db.transaction(async (tx) => {
        const row = await tx.first<OutboxRow>('SELECT * FROM outbox WHERE survey_id = ? AND kind = ?', [
          surveyId,
          SURVEY_SUBMIT,
        ])
        if (!row || inFlight.has(row.seq)) return false
        await tx.run('DELETE FROM outbox WHERE seq = ?', [row.seq])
        return true
      })
      emitter.emit()
      return withdrawn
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
