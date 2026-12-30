// Pending proposals and the two direct assistant calls. Nothing reaches a capture except through accept().
import { applyProposal, checkProposals, describeProposal, type CaptureV2, type Proposal } from '@core'
import type { Db, Tx } from './db'
import { assertEditable, isReadOnly, saveCaptureTx } from './repo'
import type { PendingProposal, ReadMeterResult, ReviewResult, TalkPhase } from './talk'
import { AuthError, NetworkError, type FetchLike, type FetchResponse, type Imaging, type MediaFiles } from './types'
import { stable } from './util'
import type { Voice } from './voice'

export const ASSISTANT_TIMEOUT_MS = 25_000

export interface TalkDeps {
  db: Db
  files: MediaFiles
  imaging: Imaging
  voice: Pick<Voice, 'retry' | 'discard'>
  now: () => number
  uuid: () => string
  epoch: () => number
  /** The same authenticated path the sync uses. */
  request: (path: string, init?: Parameters<FetchLike>[1]) => Promise<FetchResponse>
  expire: (epoch: number) => Promise<void>
  offline: () => boolean
  signedIn: () => boolean
  changed: () => void
  queued: () => void
}

interface Row {
  id: string
  room_id: string | null
  body: string
}

const captureOf = async (tx: Tx, surveyId: string) => {
  const row = await tx.first<{ capture: string | null }>('SELECT capture FROM surveys WHERE id = ?', [surveyId])
  return row?.capture ? (JSON.parse(row.capture) as CaptureV2) : null
}

const check = (capture: CaptureV2, row: Row): Proposal | undefined =>
  checkProposals(capture, row.room_id ?? undefined, [JSON.parse(row.body)]).proposals[0]

/** Hidden while the survey is read-only, so that taking the submit back brings them back. */
async function pendingTx(tx: Tx, surveyId: string): Promise<(PendingProposal & { roomId?: string })[]> {
  if (await isReadOnly(tx, surveyId)) return []
  const rows = await tx.all<Row>(
    'SELECT id, room_id, body FROM proposals WHERE survey_id = ? ORDER BY created_at, position, id',
    [surveyId]
  )
  const capture = rows.length ? await captureOf(tx, surveyId) : null
  if (!capture) return []
  return rows.flatMap((row) => {
    const proposal = check(capture, row)
    if (!proposal) return []
    return [{ id: row.id, roomId: row.room_id ?? undefined, proposal, text: describeProposal(capture, proposal) }]
  })
}

export function createTalk(deps: TalkDeps) {
  const { db, files, imaging, voice, uuid, now, epoch, request, expire, offline, signedIn, changed, queued } = deps

  const notes = (tx: Tx, surveyId: string, roomId: string | undefined) =>
    tx.all<{ id: string; status: string; attempts: number | null }>(
      `SELECT v.id, v.status, o.attempts FROM voice v LEFT JOIN outbox o ON o.subject = v.id
       WHERE v.survey_id = ? AND v.target = ? ORDER BY v.rowid`,
      [surveyId, stable({ kind: 'talk', roomId })]
    )

  function phaseOf(rows: Awaited<ReturnType<typeof notes>>): TalkPhase {
    const going = rows.filter((n) => n.status === 'waiting' || n.status === 'sending')
    if (going.length) {
      if (offline() || !signedIn()) return 'waiting'
      // A note waiting again after a send has had a failed attempt.
      return going.some((n) => n.status === 'sending' || !n.attempts) ? 'thinking' : 'waiting'
    }
    if (rows.some((n) => n.status === 'failed')) return 'failed'
    return rows.length ? 'empty' : 'idle'
  }

  const stuck = async (surveyId: string, roomId: string | undefined) =>
    (await db.transaction((tx) => notes(tx, surveyId, roomId))).filter(
      (n) => n.status === 'failed' || n.status === 'empty'
    )

  /** One of the two calls a screen waits for. Throws on anything but a 200 with a body. */
  async function ask(path: string, init: Parameters<FetchLike>[1]): Promise<any> {
    const since = epoch()
    let timer: ReturnType<typeof setTimeout> | undefined
    try {
      // The app's fetch sets its own abort signal, so the shorter limit is a race.
      return await Promise.race([
        (async () => {
          const res = await request(path, init)
          if (res.status === 401) await expire(since)
          const data = res.status === 200 ? await res.json() : null
          if (!data) throw new Error(`Request failed (${res.status})`)
          return data
        })(),
        new Promise((_, reject) => {
          timer = setTimeout(() => reject(new Error('Timed out')), ASSISTANT_TIMEOUT_MS)
        }),
      ])
    } finally {
      clearTimeout(timer)
    }
  }

  const failure = (err: unknown) => ({
    ok: false as const,
    reason:
      err instanceof NetworkError || (err instanceof AuthError && err.kind === 'offline')
        ? ('offline' as const)
        : ('unavailable' as const),
  })

  return {
    async state(surveyId: string, roomId?: string): Promise<{ phase: TalkPhase; proposals: PendingProposal[] }> {
      return db.transaction(async (tx) => ({
        phase: phaseOf(await notes(tx, surveyId, roomId)),
        proposals: (await pendingTx(tx, surveyId))
          .filter((p) => p.roomId === roomId)
          .map(({ id, proposal, text }) => ({ id, proposal, text })),
      }))
    },

    async counts(surveyId: string): Promise<{ roomId?: string; count: number }[]> {
      const pending = await db.transaction((tx) => pendingTx(tx, surveyId))
      const counts = new Map<string | undefined, number>()
      for (const p of pending) counts.set(p.roomId, (counts.get(p.roomId) ?? 0) + 1)
      return [...counts].map(([roomId, count]) => ({ roomId, count }))
    },

    /** All or nothing, and a row is gone once used, so a second tap adds nothing. */
    async accept(surveyId: string, ids: string[]): Promise<{ added: number; skipped: number }> {
      const result = await db.transaction(async (tx) => {
        await assertEditable(tx, surveyId)
        let capture = await captureOf(tx, surveyId)
        let added = 0
        let skipped = 0
        for (const id of ids) {
          const row = await tx.first<Row>('SELECT id, room_id, body FROM proposals WHERE id = ? AND survey_id = ?', [
            id,
            surveyId,
          ])
          if (!row) continue
          const proposal = capture && check(capture, row)
          const next = proposal ? applyProposal(capture!, proposal) : null
          if (next) {
            capture = next
            added++
          } else skipped++
          await tx.run('DELETE FROM proposals WHERE id = ?', [id])
        }
        if (added) await saveCaptureTx(tx, surveyId, capture!, { uuid, now })
        return { added, skipped }
      })
      changed()
      queued()
      return result
    },

    async dismiss(surveyId: string, ids: string[]): Promise<void> {
      await db.transaction(async (tx) => {
        for (const id of ids) await tx.run('DELETE FROM proposals WHERE id = ? AND survey_id = ?', [id, surveyId])
      })
      changed()
    },

    async retry(surveyId: string, roomId?: string): Promise<void> {
      for (const note of await stuck(surveyId, roomId)) await voice.retry(note.id)
    },

    async discard(surveyId: string, roomId?: string): Promise<void> {
      for (const note of await stuck(surveyId, roomId)) await voice.discard(note.id)
      // A submit may have been waiting for it.
      queued()
    },

    /** Reads a number from a photograph. Writes nothing; the photograph is temporary and goes. */
    async readMeter(surveyId: string, imageUri: string): Promise<ReadMeterResult> {
      let small: string | undefined
      try {
        if (offline()) return { ok: false, reason: 'offline' }
        small = (await imaging.compress(imageUri)).uri
        const form = new FormData()
        form.append('survey_id', surveyId)
        files.appendTemp(form, 'image', small, 'meter.jpg', 'image/jpeg')
        const data = await ask('read-meter', { method: 'POST', body: form })
        if (data.value !== null && !Number.isFinite(data.value)) return { ok: false, reason: 'unavailable' }
        return { ok: true, value: data.value, confidence: data.confidence === 'high' ? 'high' : 'low' }
      } catch (err) {
        return failure(err)
      } finally {
        for (const uri of [imageUri, small]) if (uri) await files.discard(uri).catch(() => {})
      }
    },

    async review(surveyId: string): Promise<ReviewResult> {
      try {
        if (offline()) return { ok: false, reason: 'offline' }
        const capture = await captureOf(db, surveyId)
        if (!capture) return { ok: false, reason: 'unavailable' }
        const data = await ask('review', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ survey_id: surveyId, capture }),
        })
        if (!Array.isArray(data.notes)) return { ok: false, reason: 'unavailable' }
        return { ok: true, notes: data.notes.filter((n: any) => typeof n?.text === 'string') }
      } catch (err) {
        return failure(err)
      }
    },
  }
}

export type Talk = ReturnType<typeof createTalk>
