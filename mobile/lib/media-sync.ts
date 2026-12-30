// Sending photos and voice notes. Each is its own lane, so one failure holds up nothing else.
import { checkProposals, type CaptureV2 } from '@core'
import type { Tx } from './db'
import {
  enqueue,
  isReadOnly,
  PHOTO_DELETE,
  PHOTO_ORIGINAL,
  PHOTO_PATCH,
  PHOTO_PUT,
  saveCaptureTx,
  VOICE_SEND,
  type OutboxRow,
  type PhotoRow,
} from './repo'
import { dropPhoto, QUEUE_STATUS } from './media'
import { applyTranscript } from './voice'
import type { FetchLike, FetchResponse, MediaFiles, Photo, VoiceTarget } from './types'
import { stable } from './util'

export type Outcome = 'next' | 'stop'

export interface MediaSyncDeps {
  files: MediaFiles
  now: () => number
  uuid: () => string
  request: (path: string, init?: Parameters<FetchLike>[1]) => Promise<FetchResponse>
  write: <T>(epoch: number, fn: (tx: Tx) => Promise<T>) => Promise<T | null>
  expire: (epoch: number) => Promise<void>
  retryLater: (epoch: number, row: OutboxRow) => Promise<unknown>
  /** A talk note went into the notes because suggestions were not available. */
  fellBack: () => void
}

interface NoteRow {
  file: string
  target: string
  label: string | null
  transcript: string | null
}

type TalkTarget = Extract<VoiceTarget, { kind: 'talk' }>

/** The longest note checkProposals accepts; a long recording is offered as several. */
const NOTE_LENGTH = 2000
const pieces = (text: string) =>
  text.match(new RegExp(`\\S[\\s\\S]{0,${NOTE_LENGTH - 1}}(?=\\s|$)|\\S{${NOTE_LENGTH}}`, 'g')) ?? []

/** Two proposals for the same change are one, whatever words led to them (as in core). */
const sameChange = (p: object) => stable({ ...p, quote: undefined })

const getRow = (tx: Tx, id: string) => tx.first<PhotoRow>('SELECT * FROM photos WHERE id = ?', [id])

/** 'uploaded' once nothing but a delete is left to send. */
async function settle(tx: Tx, id: string) {
  await tx.run(`UPDATE photos SET error = NULL, status = ${QUEUE_STATUS} WHERE id = ?`, [id])
}

const meta = (p: { description?: unknown; visibility?: unknown; category?: unknown }) =>
  JSON.stringify([p.description ?? '', p.visibility ?? 'customer', p.category])

export function mediaHandlers({ files, now, uuid, request, write, expire, retryLater, fellBack }: MediaSyncDeps) {
  const fail = (epoch: number, row: OutboxRow, reason: string) =>
    write(epoch, async (tx) => {
      await tx.run('UPDATE outbox SET blocked_reason = ? WHERE seq = ?', [reason, row.seq])
      if (row.kind === VOICE_SEND) {
        await tx.run("UPDATE voice SET status = 'failed', error = ? WHERE id = ?", [reason, row.subject])
        return
      }
      // A refused removal is dropped and the photo comes back, rather than hiding the problem.
      if (row.kind === PHOTO_DELETE) {
        await tx.run('DELETE FROM outbox WHERE seq = ?', [row.seq])
        await tx.run('UPDATE photos SET deleted_at = NULL WHERE id = ?', [row.subject])
      }
      await tx.run("UPDATE photos SET status = 'failed', error = ? WHERE id = ?", [reason, row.subject])
    })

  /** Sends, then deals with everything but success. Null means `data` is not usable. */
  async function send(
    epoch: number,
    row: OutboxRow,
    what: string,
    path: string,
    init: Parameters<FetchLike>[1],
    missingIsDone = false
  ): Promise<{ data: any } | Outcome> {
    const res = await request(path, init)
    const data = await res.json().catch(() => null)
    const { status } = res
    if ((status === 200 || status === 201) && data) return { data }
    if (status === 404 && missingIsDone) return { data: null }
    if (status === 401) {
      await expire(epoch)
      return 'stop'
    }
    if (status >= 400 && status < 500 && status !== 408 && status !== 429) {
      const why =
        status === 403
          ? 'you are no longer allowed to update this survey.'
          : status === 404
            ? 'this survey no longer exists on the server.'
            : status === 413
              ? 'it is too large.'
              : `the server would not accept it (${data?.error ?? `error ${status}`}).`
      await fail(epoch, row, `${what} could not be sent: ${why}`)
      return 'next'
    }
    await retryLater(epoch, row)
    return 'next'
  }

  const retry = async (epoch: number, row: OutboxRow) => {
    await retryLater(epoch, row)
    return 'next' as const
  }

  async function upload(epoch: number, row: OutboxRow): Promise<Outcome> {
    const original = row.kind === PHOTO_ORIGINAL
    const photo = await write(epoch, (tx) => getRow(tx, row.subject!))
    const name = original ? photo?.original_name : photo?.local_uri
    if (!photo || !name || !files.exists('photos', name)) {
      await fail(epoch, row, 'The photo file is missing from this phone.')
      return 'next'
    }
    const form = new FormData()
    const fields: Record<string, string | undefined> = original
      ? { id: photo.id, step: photo.step, variant: 'original' }
      : {
          id: photo.id,
          step: photo.step,
          category: photo.category,
          room_id: photo.room_id ?? undefined,
          description: photo.description,
          visibility: photo.visibility,
          taken_at: photo.taken_at ?? undefined,
          width: String(photo.width || ''),
          height: String(photo.height || ''),
        }
    for (const [key, value] of Object.entries(fields)) if (value) form.append(key, value)
    files.append(form, 'file', 'photos', name, `${photo.id}.jpg`, 'image/jpeg')

    const reply = await send(epoch, row, 'A photo', `surveys/${row.survey_id}/photos`, { method: 'POST', body: form })
    if (typeof reply === 'string') return reply
    const saved = reply.data.photo as Photo | undefined
    if (original ? !reply.data.original_path : !saved) return retry(epoch, row)

    await write(epoch, async (tx) => {
      await tx.run('DELETE FROM outbox WHERE seq = ?', [row.seq])
      const current = await getRow(tx, photo.id)
      if (!current) return
      if (saved) {
        await tx.run('UPDATE photos SET storage_path = ?, uploaded_at = ? WHERE id = ?', [
          (saved.storage_path as string) ?? null,
          now(),
          photo.id,
        ])
        // Edited while in flight, or the server kept an earlier copy's details.
        if (current.meta_dirty) {
          if (meta(saved) === meta(current)) {
            await tx.run('UPDATE photos SET meta_dirty = 0 WHERE id = ?', [photo.id])
          } else if (!(await tx.first('SELECT 1 AS x FROM outbox WHERE subject = ? AND kind = ?', [photo.id, PHOTO_PATCH]))) {
            await enqueue(tx, row.survey_id, PHOTO_PATCH, photo.id, uuid(), now())
          }
        }
      }
      await settle(tx, photo.id)
    })
    return 'next'
  }

  const hasNote = async (tx: Tx, id: string) => !!(await tx.first('SELECT 1 AS x FROM voice WHERE id = ?', [id]))

  /** One transaction: the note leaves the queue exactly when its words are saved. */
  async function keepWords(tx: Tx, row: OutboxRow, target: VoiceTarget, label: string | null, text: string) {
    await tx.run('DELETE FROM outbox WHERE seq = ?', [row.seq])
    await saveCaptureTx(tx, row.survey_id, (c) => applyTranscript(c, target, text, label), { uuid, now })
    await tx.run('DELETE FROM voice WHERE id = ?', [row.subject])
  }

  /** The capture to make proposals against; null when the words can only be kept as notes. */
  async function proposable(tx: Tx, surveyId: string, roomId: string | undefined) {
    if (await isReadOnly(tx, surveyId)) return null
    const survey = await tx.first<{ capture: string }>('SELECT capture FROM surveys WHERE id = ?', [surveyId])
    const capture = JSON.parse(survey!.capture) as CaptureV2
    return roomId && !capture.rooms.some((r) => r.id === roomId) ? null : capture
  }

  async function propose(tx: Tx, row: OutboxRow, roomId: string | undefined, raw: unknown[], text: string) {
    const capture = (await proposable(tx, row.survey_id, roomId))!
    const pending = await tx.all<{ body: string }>('SELECT body FROM proposals WHERE survey_id = ? AND room_id IS ?', [
      row.survey_id,
      roomId ?? null,
    ])
    const seen = new Set(pending.map((p) => sameChange(JSON.parse(p.body))))
    const all = [
      ...checkProposals(capture, roomId, raw, text).proposals,
      // Always offered, so the surveyor can keep the words themselves.
      ...pieces(text).map((piece) => ({ kind: 'note' as const, roomId, text: piece, quote: piece })),
    ]
    for (const [i, proposal] of all.entries()) {
      const signature = sameChange(proposal)
      if (seen.has(signature)) continue
      seen.add(signature)
      await tx.run(
        'INSERT OR REPLACE INTO proposals (id, survey_id, room_id, position, body, created_at) VALUES (?, ?, ?, ?, ?, ?)',
        [`${row.subject}:${i}`, row.survey_id, roomId ?? null, i, JSON.stringify(proposal), now()]
      )
    }
    await tx.run('DELETE FROM outbox WHERE seq = ?', [row.seq])
    await tx.run('DELETE FROM voice WHERE id = ?', [row.subject])
  }

  /** The second half of a talk note: the words are saved, now ask what they fill in. */
  async function extract(epoch: number, row: OutboxRow, note: NoteRow, target: TalkTarget, text: string): Promise<Outcome> {
    const { roomId } = target
    const removeFile = () => files.remove('voice', note.file).catch(() => {})
    const before = await write(epoch, async (tx) => {
      if (!(await hasNote(tx, row.subject!))) return null
      const capture = await proposable(tx, row.survey_id, roomId)
      if (!capture) await keepWords(tx, row, target, note.label, text)
      return { capture }
    })
    if (!before) return 'next'
    if (!before.capture) {
      await removeFile()
      return 'next'
    }

    const room = before.capture.rooms.find((r) => r.id === roomId)
    const res = await request('extract', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        survey_id: row.survey_id,
        transcript: text,
        ...(room ? { room } : { property_works: before.capture.property_works }),
      }),
    })
    const data = await res.json().catch(() => null)
    if (res.status === 401) {
      await expire(epoch)
      return 'stop'
    }
    // Not retried: an assistant that is down must never hold up capture or submit.
    const usable = res.status === 200 && Array.isArray(data?.proposals)

    const done = await write(epoch, async (tx) => {
      if (!(await hasNote(tx, row.subject!))) return null
      if (usable && (await proposable(tx, row.survey_id, roomId))) {
        await propose(tx, row, roomId, data.proposals, text)
        return 'proposed'
      }
      await keepWords(tx, row, target, note.label, text)
      return usable ? 'kept' : 'fallback'
    })
    if (done) await removeFile()
    if (done === 'fallback') fellBack()
    return 'next'
  }

  return {
    [PHOTO_PUT]: upload,
    [PHOTO_ORIGINAL]: upload,

    async [PHOTO_PATCH](epoch: number, row: OutboxRow): Promise<Outcome> {
      const photo = await write(epoch, (tx) => getRow(tx, row.subject!))
      if (!photo) return (await write(epoch, (tx) => tx.run('DELETE FROM outbox WHERE seq = ?', [row.seq])), 'next')
      const body = { description: photo.description, visibility: photo.visibility, category: photo.category }
      const reply = await send(
        epoch,
        row,
        'A photo change',
        `surveys/${row.survey_id}/photos/${photo.id}`,
        { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) },
        true
      )
      if (typeof reply === 'string') return reply
      if (reply.data && !reply.data.photo) return retry(epoch, row)
      await write(epoch, async (tx) => {
        await tx.run('DELETE FROM outbox WHERE seq = ?', [row.seq])
        const current = await getRow(tx, photo.id)
        if (current && meta(current) === meta(body)) {
          await tx.run('UPDATE photos SET meta_dirty = 0 WHERE id = ?', [photo.id])
        }
        await settle(tx, photo.id)
      })
      return 'next'
    },

    async [PHOTO_DELETE](epoch: number, row: OutboxRow): Promise<Outcome> {
      const reply = await send(
        epoch,
        row,
        'A photo removal',
        `surveys/${row.survey_id}/photos/${row.subject}`,
        { method: 'DELETE' },
        true
      )
      if (typeof reply === 'string') return reply
      const names = await write(epoch, async (tx) => {
        const survey = await tx.first<{ photos: string | null }>('SELECT photos FROM surveys WHERE id = ?', [
          row.survey_id,
        ])
        const kept = (JSON.parse(survey?.photos ?? '[]') as Photo[]).filter((p) => p.id !== row.subject)
        await tx.run('UPDATE surveys SET photos = ? WHERE id = ?', [JSON.stringify(kept), row.survey_id])
        const photo = await getRow(tx, row.subject!)
        await tx.run('DELETE FROM outbox WHERE seq = ?', [row.seq])
        return photo ? dropPhoto(tx, photo) : []
      })
      for (const name of names ?? []) await files.remove('photos', name).catch(() => {})
      return 'next'
    },

    async [VOICE_SEND](epoch: number, row: OutboxRow): Promise<Outcome> {
      const note = await write(epoch, (tx) =>
        tx.first<NoteRow>('SELECT * FROM voice WHERE id = ?', [row.subject])
      )
      // Once a talk note has its words saved, the recording is not needed to go on.
      if (!note || (note.transcript === null && !files.exists('voice', note.file))) {
        await fail(epoch, row, 'The recording is missing from this phone.')
        return 'next'
      }
      const target = JSON.parse(note.target) as VoiceTarget
      let text = note.transcript
      if (text === null) {
        const form = new FormData()
        files.append(form, 'audio', 'voice', note.file, note.file, 'audio/mp4')
        const reply = await send(epoch, row, 'A voice note', 'transcribe', { method: 'POST', body: form })
        if (typeof reply === 'string') return reply
        if (typeof reply.data.text !== 'string') return retry(epoch, row)
        text = reply.data.text.trim()
        // Saved on its own, so that a retry never pays for the same words twice.
        if (text && target.kind === 'talk') {
          await write(epoch, (tx) => tx.run('UPDATE voice SET transcript = ? WHERE id = ?', [text, row.subject]))
        }
      }
      if (text && target.kind === 'talk') return extract(epoch, row, note, target, text)

      const applied = await write(epoch, async (tx) => {
        if (!(await hasNote(tx, row.subject!))) return false
        if (!text) {
          await tx.run('DELETE FROM outbox WHERE seq = ?', [row.seq])
          await tx.run("UPDATE voice SET status = 'empty', error = NULL WHERE id = ?", [row.subject])
          return false
        }
        await keepWords(tx, row, target, note.label, text)
        return true
      })
      if (applied) await files.remove('voice', note.file).catch(() => {})
      return 'next'
    },
  }
}

/** After a fresh download: take the server's details, and drop photos deleted elsewhere. */
export async function reconcilePhotos(tx: Tx, surveyId: string, server: Photo[], fetchedAt: number) {
  const settled = await tx.all<PhotoRow>(
    `SELECT * FROM photos WHERE survey_id = ? AND status = 'uploaded' AND deleted_at IS NULL
       AND id NOT IN (SELECT subject FROM outbox WHERE subject IS NOT NULL)`,
    [surveyId]
  )
  for (const row of settled) {
    const theirs = server.find((p) => p.id === row.id)
    if (theirs) {
      await tx.run('UPDATE photos SET description = ?, visibility = ?, category = ? WHERE id = ?', [
        (theirs.description as string) ?? '',
        (theirs.visibility as string) ?? 'customer',
        theirs.category,
        row.id,
      ])
    } else if ((row.uploaded_at ?? 0) < fetchedAt) {
      await tx.run('DELETE FROM photos WHERE id = ?', [row.id])
    }
  }
}
