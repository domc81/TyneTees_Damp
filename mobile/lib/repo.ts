import { applyDerivations, type CaptureV2 } from '@core'
import type { Db, Tx } from './db'
import type { Job, Photo } from './types'
import { createEmitter, stable, type Emitter } from './util'

export const CAPTURE_PUT = 'capture.put'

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
}

export type JobEntry = Job & { downloaded: boolean; waiting: boolean; blockedReason: string | null }

export interface SurveyRecord {
  job: Job
  capture: CaptureV2 | null
  photos: Photo[]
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

export async function hasOutbox(tx: Tx, surveyId: string): Promise<boolean> {
  return !!(await tx.first('SELECT 1 AS x FROM outbox WHERE survey_id = ? LIMIT 1', [surveyId]))
}

/** Unsent changes. Photos count until their status is 'uploaded'. */
export async function countPending(tx: Tx): Promise<number> {
  const row = await tx.first<{ n: number }>(
    "SELECT (SELECT COUNT(*) FROM outbox) + (SELECT COUNT(*) FROM photos WHERE status <> 'uploaded') AS n"
  )
  return row!.n
}

export function createRepo({ db, now, uuid, emitter = createEmitter() }: RepoDeps) {
  return {
    subscribe: emitter.subscribe,
    changed: emitter.emit,
    pendingCount: () => countPending(db),

    async getJobs(): Promise<JobEntry[]> {
      const rows = await db.all<{ job: string; downloaded: number; waiting: number; reason: string | null }>(
        `SELECT s.job, s.capture IS NOT NULL AS downloaded,
           EXISTS (SELECT 1 FROM outbox o WHERE o.survey_id = s.id) AS waiting,
           (SELECT o.blocked_reason FROM outbox o
             WHERE o.survey_id = s.id AND o.blocked_reason IS NOT NULL ORDER BY o.seq LIMIT 1) AS reason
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
        const local = await tx.all<Photo & { meta: string | null }>(
          'SELECT id, step, category, room_id, local_uri, meta, status FROM photos WHERE survey_id = ?',
          [id]
        )
        const ids = new Set(local.map((p) => p.id))
        return {
          job: JSON.parse(row.job) as Job,
          capture: row.capture ? (JSON.parse(row.capture) as CaptureV2) : null,
          photos: [
            ...server.filter((p) => !ids.has(p.id)),
            ...local.map((p) => ({ ...p, meta: p.meta ? JSON.parse(p.meta) : undefined })),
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
        const row = await tx.first<{ capture: string | null }>('SELECT capture FROM surveys WHERE id = ?', [
          surveyId,
        ])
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
          'SELECT * FROM outbox WHERE survey_id = ? ORDER BY seq DESC LIMIT 1',
          [surveyId]
        )
        // attempts is raised before a send, so 0 also means "not in flight".
        if (last && last.kind === CAPTURE_PUT && last.attempts === 0) {
          await tx.run('UPDATE outbox SET payload = ? WHERE seq = ?', [JSON.stringify({ capture }), last.seq])
        } else {
          await insertCapturePut(tx, surveyId, capture, uuid(), now())
        }
        return capture
      })
      emitter.emit()
      return saved
    },

    async syncCounts(): Promise<{ waiting: number; blocked: Blocked[] }> {
      return db.transaction(async (tx) => ({
        waiting: await countPending(tx),
        blocked: await tx.all<Blocked>(
          `SELECT survey_id AS surveyId, MIN(blocked_reason) AS reason FROM outbox
           WHERE blocked_reason IS NOT NULL GROUP BY survey_id`
        ),
      }))
    },
  }
}

export type Repo = ReturnType<typeof createRepo>
