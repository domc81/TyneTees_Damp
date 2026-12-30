import { applyDerivations, type CaptureV2 } from '@core'
import { kvGet, kvSet, type Db, type Tx } from './db'
import { dayKey, tomorrowKey } from './dates'
import { merge3 } from './merge'
import { dropPhoto, QUEUE_STATUS, UNDO_MS } from './media'
import { mediaHandlers, reconcilePhotos, type Outcome } from './media-sync'
import {
  CAPTURE_PUT,
  hasOutbox,
  insertCapturePut,
  LIVE,
  PHOTO_DELETE,
  PHOTO_ORIGINAL,
  PHOTO_PUT,
  SURVEY_SUBMIT,
  unsent,
  VOICE_SEND,
  type OutboxRow,
  type PhotoRow,
  type Repo,
} from './repo'
import type { Session } from './session'
import {
  AuthError,
  NetworkError,
  type Config,
  type FetchLike,
  type FetchResponse,
  type Job,
  type MediaFiles,
  type SurveyResponse,
} from './types'
import { createEmitter, stable } from './util'

export interface SyncDeps {
  db: Db
  repo: Repo
  session: Session
  fetch: FetchLike
  now: () => number
  random: () => number
  uuid: () => string
  config: Config
  files: MediaFiles
}

const BASE_DELAY = 2_000
const MAX_DELAY = 300_000
const MAX_CONFLICTS = 3

export function backoffDelay(attempts: number, random: number): number {
  const delay = Math.min(BASE_DELAY * 2 ** Math.max(0, attempts - 1), MAX_DELAY)
  return Math.min(Math.round(delay * (0.8 + 0.4 * random)), MAX_DELAY)
}

/** A wait far longer than we ever set means the device clock moved back. */
const isDue = (row: OutboxRow, now: number) => row.next_attempt_at <= now || row.next_attempt_at - now > MAX_DELAY

class ApiError extends Error {
  constructor(public status: number) {
    super(`Request failed (${status})`)
  }
}

export function errorMessage(err: unknown): string {
  if (err instanceof NetworkError || (err instanceof AuthError && err.kind === 'offline')) {
    return 'No connection. Showing what is saved on this device.'
  }
  if (err instanceof AuthError || (err instanceof ApiError && err.status === 401)) return 'Sign in again to sync.'
  if (err instanceof ApiError && err.status === 403) return 'This survey is not assigned to you.'
  if (err instanceof ApiError && err.status === 404) return 'This survey no longer exists on the server.'
  return 'The server could not be reached properly. Try again shortly.'
}

async function body(res: FetchResponse): Promise<any> {
  try {
    return await res.json()
  } catch {
    return null
  }
}

function blockedReason(status: number, data: any): string {
  if (status === 403) return 'You are no longer allowed to update this survey.'
  if (status === 404) return 'This survey no longer exists on the server.'
  const issue = data?.issues?.[0]
  const detail = issue ? ` (${issue.path}: ${issue.message})` : ''
  return `The server would not accept this survey: ${data?.error ?? `error ${status}`}${detail}`
}

export function createSync({ db, repo, session, fetch, now, random, uuid, config, files }: SyncDeps) {
  const emitter = createEmitter()
  const fallback = createEmitter()
  let running: Promise<void> | null = null
  let again = false
  let lastError: string | null = null

  const request = (path: string, init?: Parameters<FetchLike>[1]) =>
    session.authedFetch(`${config.apiBaseUrl}/api/mobile/${path}`, init, fetch)

  /** A transaction that does nothing if the user signed out since `epoch`. */
  const write = <T>(epoch: number, fn: (tx: Tx) => Promise<T>) =>
    db.transaction(async (tx) => (epoch === session.epoch() ? fn(tx) : null))

  /** A 401 belonging to a signed-out account must not expire the next one. */
  const expire = async (epoch: number) => {
    if (epoch === session.epoch()) await session.markExpired()
  }

  async function getJson(path: string): Promise<any> {
    const res = await request(path)
    if (res.status !== 200) throw new ApiError(res.status)
    const data = await body(res)
    if (!data) throw new ApiError(res.status) // e.g. a captive portal page
    return data
  }

  async function getSurvey(id: string): Promise<SurveyResponse> {
    const data = await getJson(`surveys/${id}`)
    if (data.capture?.version !== 2 || !data.updated_at || !data.survey) throw new ApiError(200)
    return data as SurveyResponse
  }

  const upsertJob = (tx: Tx, job: Job) =>
    tx.run(
      `INSERT INTO surveys (id, job, booking_date, start_time) VALUES (?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET job = excluded.job, booking_date = excluded.booking_date,
         start_time = excluded.start_time`,
      [job.id, JSON.stringify(job), job.booking?.booking_date ?? null, job.booking?.start_time ?? null]
    )

  const snapshot = (tx: Tx, id: string) =>
    tx.first<{ version: string | null; capture: string | null; base_capture: string | null }>(
      'SELECT version, capture, base_capture FROM surveys WHERE id = ?',
      [id]
    )

  async function downloadSurvey(id: string): Promise<void> {
    const epoch = session.epoch()
    const before = await snapshot(db, id)
    const fetchedAt = now()
    const data = await getSurvey(id)
    await write(epoch, async (tx) => {
      const current = await snapshot(tx, id)
      await upsertJob(tx, data.survey)
      await reconcilePhotos(tx, id, data.photos ?? [], fetchedAt)
      // An edit, or a send that finished while we were fetching, makes this response stale.
      const stale = (await hasOutbox(tx, id)) || (current?.version ?? null) !== (before?.version ?? null)
      if (stale) {
        await tx.run('UPDATE surveys SET photos = ? WHERE id = ?', [JSON.stringify(data.photos ?? []), id])
        return
      }
      const capture = JSON.stringify(data.capture)
      await tx.run(
        `UPDATE surveys SET capture = ?, base_capture = ?, version = ?, photos = ?, downloaded_at = ?,
           downloaded_job_updated_at = ? WHERE id = ?`,
        [capture, capture, data.updated_at, JSON.stringify(data.photos ?? []), now(), data.survey.updated_at, id]
      )
    })
    repo.changed()
  }

  const block = (epoch: number, row: OutboxRow, reason: string) =>
    write(epoch, (tx) => tx.run('UPDATE outbox SET blocked_reason = ? WHERE seq = ?', [reason, row.seq]))

  const retryLater = (epoch: number, row: OutboxRow) =>
    write(epoch, async (tx) => {
      await tx.run('UPDATE outbox SET next_attempt_at = ? WHERE seq = ?', [
        now() + backoffDelay(row.attempts, random()),
        row.seq,
      ])
      if (!row.subject) return
      await tx.run("UPDATE photos SET status = 'waiting' WHERE id = ? AND status = 'uploading'", [row.subject])
      await tx.run("UPDATE voice SET status = 'waiting' WHERE id = ? AND status = 'sending'", [row.subject])
    })

  async function applySaved(epoch: number, row: OutboxRow, server: CaptureV2, version: string) {
    const sent = (JSON.parse(row.payload) as { capture: CaptureV2 }).capture
    await write(epoch, async (tx) => {
      await tx.run('DELETE FROM outbox WHERE seq = ?', [row.seq])
      const survey = await snapshot(tx, row.survey_id)
      if (!survey?.capture) return
      // Unchanged since it was sent: this is simply the server's capture.
      const merged = merge3(sent, JSON.parse(survey.capture) as CaptureV2, server)
      await tx.run('UPDATE surveys SET capture = ?, base_capture = ?, version = ? WHERE id = ?', [
        JSON.stringify(merged),
        JSON.stringify(server),
        version,
        row.survey_id,
      ])
      // Later edits were made on top of what we sent; bring them onto the server's copy.
      const next = await tx.first<OutboxRow>(
        'SELECT * FROM outbox WHERE survey_id = ? AND kind = ? AND attempts = 0 ORDER BY seq DESC LIMIT 1',
        [row.survey_id, CAPTURE_PUT]
      )
      if (next) {
        await tx.run('UPDATE outbox SET payload = ? WHERE seq = ?', [JSON.stringify({ capture: merged }), next.seq])
      } else if (stable(merged) !== stable(server)) {
        await insertCapturePut(tx, row.survey_id, merged, uuid(), now())
      }
    })
  }

  async function resolveConflict(epoch: number, surveyId: string, conflicts: number) {
    const data = await getSurvey(surveyId)
    await write(epoch, async (tx) => {
      const survey = await snapshot(tx, surveyId)
      if (!survey?.capture) return
      const base = survey.base_capture ? (JSON.parse(survey.base_capture) as CaptureV2) : undefined
      const merged = applyDerivations(merge3(base, JSON.parse(survey.capture) as CaptureV2, data.capture)).capture
      await tx.run('UPDATE surveys SET capture = ?, base_capture = ?, version = ?, photos = ? WHERE id = ?', [
        JSON.stringify(merged),
        JSON.stringify(data.capture),
        data.updated_at,
        JSON.stringify(data.photos ?? []),
        surveyId,
      ])
      await tx.run('DELETE FROM outbox WHERE survey_id = ? AND kind = ?', [surveyId, CAPTURE_PUT])
      const wait = conflicts > MAX_CONFLICTS ? now() + backoffDelay(conflicts, random()) : 0
      await insertCapturePut(tx, surveyId, merged, uuid(), now(), wait)
    })
  }

  // One handler per outbox kind.
  const handlers: Record<
    string,
    (epoch: number, row: OutboxRow, version: string | null, conflicts: Map<string, number>) => Promise<Outcome>
  > = {
    ...mediaHandlers({ files, now, uuid, request, write, expire, retryLater, fellBack: fallback.emit }),
    async [CAPTURE_PUT](epoch, row, version, conflicts) {
      const res = await request(`surveys/${row.survey_id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': row.key,
          ...(version ? { 'If-Match': version } : {}),
        },
        body: row.payload,
      })
      const data = await body(res)
      const { status } = res
      if (status === 200 && data?.updated_at && data.capture?.version === 2) {
        await applySaved(epoch, row, data.capture, data.updated_at)
        return 'next'
      }
      if (status === 401) {
        await expire(epoch)
        return 'stop'
      }
      // A 409 without a version is not a stale write (e.g. a room id used elsewhere).
      if (status === 409 && data?.updated_at) {
        const count = (conflicts.get(row.survey_id) ?? 0) + 1
        conflicts.set(row.survey_id, count)
        await resolveConflict(epoch, row.survey_id, count)
        return 'next'
      }
      if (status >= 400 && status < 500 && status !== 408 && status !== 429) {
        await block(epoch, row, blockedReason(status, data))
        return 'next'
      }
      await retryLater(epoch, row)
      return 'stop'
    },
    async [SURVEY_SUBMIT](epoch, row) {
      const res = await request(`surveys/${row.survey_id}/submit`, { method: 'POST' })
      const data = await body(res)
      const { status } = res
      const rejected = status === 422 && Array.isArray(data?.checks)
      if ((status === 200 && data?.completed) || rejected) {
        await write(epoch, async (tx) => {
          await tx.run('DELETE FROM outbox WHERE seq = ?', [row.seq])
          if (rejected) {
            await tx.run('UPDATE surveys SET submit_checks = ? WHERE id = ?', [JSON.stringify(data.checks), row.survey_id])
          } else {
            // Kept until now so that withdrawing the submit brought them back.
            await tx.run('DELETE FROM proposals WHERE survey_id = ?', [row.survey_id])
            await tx.run(
              `UPDATE surveys SET job = json_set(job, '$.survey_completed', json('true')), submit_checks = NULL
               WHERE id = ?`,
              [row.survey_id]
            )
          }
        })
        return 'next'
      }
      if (status === 401) {
        await expire(epoch)
        return 'stop'
      }
      if (status >= 400 && status < 500 && status !== 408 && status !== 429) {
        await block(epoch, row, blockedReason(status, data))
        return 'next'
      }
      await retryLater(epoch, row)
      return 'stop'
    },
  }

  /** A submit goes last; a removal waits out the undo period, judged from when it was made. */
  async function ready(tx: Tx, row: OutboxRow) {
    if (row.kind === SURVEY_SUBMIT) {
      const left = await unsent(tx, row.survey_id)
      return !left.answers && !left.photos && !left.voice
    }
    if (row.kind !== PHOTO_DELETE) return true
    const photo = await tx.first<{ at: number | null }>('SELECT deleted_at AS at FROM photos WHERE id = ?', [
      row.subject,
    ])
    const age = now() - (photo?.at ?? 0)
    return age >= UNDO_MS || age < -UNDO_MS // or the clock moved back
  }

  /** The oldest due row among the head of each lane; captures go first. */
  async function claim(epoch: number) {
    return write(epoch, async (tx) => {
      const heads = await tx.all<OutboxRow>(
        `SELECT * FROM outbox WHERE seq IN (SELECT MIN(seq) FROM outbox WHERE ${LIVE} GROUP BY survey_id, subject)
         ORDER BY subject IS NOT NULL, seq`
      )
      for (const row of heads) {
        if (row.blocked_reason || !handlers[row.kind] || !isDue(row, now()) || !(await ready(tx, row))) continue
        // Persisted before sending: from here the key and payload are frozen.
        await tx.run('UPDATE outbox SET attempts = attempts + 1, next_attempt_at = 0 WHERE seq = ?', [row.seq])
        if (row.kind === PHOTO_PUT || row.kind === PHOTO_ORIGINAL) {
          await tx.run("UPDATE photos SET status = 'uploading', sent = 1 WHERE id = ?", [row.subject])
        }
        if (row.kind === VOICE_SEND) await tx.run("UPDATE voice SET status = 'sending' WHERE id = ?", [row.subject])
        const survey = await snapshot(tx, row.survey_id)
        // Inside the transaction, so a withdraw cannot slip in before the send.
        repo.inFlight.add(row.seq)
        return { row: { ...row, attempts: row.attempts + 1 }, version: survey?.version ?? null }
      }
      return null
    })
  }

  async function push(epoch: number): Promise<boolean> {
    const conflicts = new Map<string, number>()
    for (;;) {
      if (session.state().status !== 'signed_in') return false
      const claimed = await claim(epoch)
      if (!claimed) return true
      const { row, version } = claimed
      if (row.subject) repo.changed()
      let outcome: Outcome
      try {
        outcome = await handlers[row.kind](epoch, row, version, conflicts)
      } catch (err) {
        if (err instanceof AuthError && err.kind !== 'offline') return false
        // The 409 refetch can be refused too.
        if (err instanceof ApiError && [403, 404].includes(err.status)) {
          await block(epoch, row, blockedReason(err.status, null))
          outcome = 'next'
        } else {
          if (err instanceof ApiError && err.status === 401) await expire(epoch)
          else await retryLater(epoch, row)
          lastError = errorMessage(err)
          outcome = 'stop'
        }
      } finally {
        repo.inFlight.delete(row.seq)
        repo.changed()
      }
      if (outcome === 'stop') return false
    }
  }

  async function pull(epoch: number) {
    const { jobs } = await getJson('jobs')
    if (!Array.isArray(jobs)) throw new ApiError(200)
    const names = await write(epoch, async (tx) => {
      for (const job of jobs as Job[]) await upsertJob(tx, job)
      const listed = new Set((jobs as Job[]).map((j) => j.id))
      const gone = await tx.all<{ id: string }>(
        `SELECT id FROM surveys s WHERE NOT EXISTS (SELECT 1 FROM outbox o WHERE o.survey_id = s.id)
           AND NOT EXISTS (SELECT 1 FROM photos p WHERE p.survey_id = s.id AND p.status <> 'uploaded')
           AND NOT EXISTS (SELECT 1 FROM voice v WHERE v.survey_id = s.id)`
      )
      const dropped: string[] = []
      for (const { id } of gone.filter((s) => !listed.has(s.id))) {
        for (const photo of await tx.all<PhotoRow>('SELECT * FROM photos WHERE survey_id = ?', [id])) {
          dropped.push(...(await dropPhoto(tx, photo)))
        }
        await tx.run('DELETE FROM proposals WHERE survey_id = ?', [id])
        await tx.run('DELETE FROM surveys WHERE id = ?', [id])
      }
      await kvSet(tx, 'last_synced_at', String(now()))
      return dropped
    })
    for (const name of names ?? []) await files.remove('photos', name).catch(() => {})
    repo.changed()

    const days = [dayKey(new Date(now())), tomorrowKey(new Date(now()))]
    for (const job of jobs as Job[]) {
      if (!job.booking || !days.includes(job.booking.booking_date)) continue
      if (epoch !== session.epoch() || session.state().status !== 'signed_in') return
      const have = await db.first<{ at: string | null }>(
        'SELECT downloaded_job_updated_at AS at FROM surveys WHERE id = ?',
        [job.id]
      )
      if (have?.at === job.updated_at || (await hasOutbox(db, job.id))) continue
      await downloadSurvey(job.id).catch(() => {})
    }
  }

  async function pass() {
    if (session.state().status !== 'signed_in') return
    const epoch = session.epoch()
    lastError = null
    if (!(await push(epoch))) return
    try {
      await pull(epoch)
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) await expire(epoch)
      lastError = errorMessage(err)
    }
  }

  /** One run at a time; a call during a run causes one more pass. */
  function run(): Promise<void> {
    if (running) {
      again = true
      return running
    }
    running = (async () => {
      emitter.emit()
      try {
        do {
          again = false
          await pass()
        } while (again)
      } catch (err) {
        lastError = errorMessage(err)
      } finally {
        running = null
        emitter.emit()
      }
    })()
    return running
  }

  return {
    subscribe: emitter.subscribe,
    onFallback: fallback.subscribe,
    request,
    expire,
    run,
    downloadSurvey,
    /** For manual sync, app foreground and connectivity regained. */
    async syncNow({ retryBlocked = false } = {}) {
      await db.run(`UPDATE outbox SET next_attempt_at = 0${retryBlocked ? ', blocked_reason = NULL' : ''}`)
      if (retryBlocked) {
        await db.run(`UPDATE photos SET error = NULL, status = ${QUEUE_STATUS} WHERE status = 'failed'`)
        await db.run("UPDATE voice SET status = 'waiting', error = NULL WHERE status = 'failed'")
      }
      await run()
    },
    isRunning: () => !!running,
    lastError: () => lastError,
    lastSyncedAt: async () => Number(await kvGet(db, 'last_synced_at')) || null,
  }
}

export type Sync = ReturnType<typeof createSync>
