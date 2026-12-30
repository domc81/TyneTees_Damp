// Spoken notes: one recording at a time, saved to a file and queued for transcription.
import type { CaptureV2 } from '@core'
import type { Db, Tx } from './db'
import { enqueue, isReadOnly, VOICE_SEND } from './repo'
import type { MediaFiles, Recorder, VoiceNote, VoiceTarget } from './types'
import { createEmitter, createMutex, stable } from './util'

export const MAX_SECONDS = 300
/** A talk recording shorter than this was an accidental press. */
export const MIN_TALK_SECONDS = 0.6
const TICK_MS = 250

export interface VoiceDeps {
  db: Db
  files: MediaFiles
  recorder: Recorder
  now: () => number
  uuid: () => string
  epoch: () => number
  changed: () => void
  /** A note was queued. */
  queued: () => void
}

const append = (text: string | undefined, more: string) => (text?.trim() ? `${text}\n${more}` : more)

/** Appends a transcript to its target; a deleted room or defect leaves it in the survey comments. */
export function applyTranscript(
  capture: CaptureV2,
  target: VoiceTarget,
  text: string,
  label: string | null
): CaptureV2 {
  if (target.kind === 'external') {
    const e = capture.external
    return { ...capture, external: { ...e, notes: append(e.notes, text), raw_notes: append(e.raw_notes, text) } }
  }
  if (target.kind === 'room' || target.kind === 'talk') {
    if (capture.rooms.some((r) => r.id === target.roomId)) {
      return {
        ...capture,
        rooms: capture.rooms.map((r) =>
          r.id === target.roomId ? { ...r, notes: append(r.notes, text), raw_notes: append(r.raw_notes, text) } : r
        ),
      }
    }
  } else if (target.kind === 'custom_defect' && capture.external.custom_defects?.some((d) => d.id === target.defectId)) {
    const custom_defects = capture.external.custom_defects.map((d) =>
      d.id === target.defectId
        ? { ...d, description: append(d.description, text), raw_description: append(d.raw_description, text) }
        : d
    )
    return { ...capture, external: { ...capture.external, custom_defects } }
  }
  return { ...capture, comments: append(capture.comments, label ? `${label}: ${text}` : text) }
}

export async function targetLabel(tx: Tx, surveyId: string, target: VoiceTarget): Promise<string | null> {
  const row = await tx.first<{ capture: string | null }>('SELECT capture FROM surveys WHERE id = ?', [surveyId])
  if (!row?.capture || target.kind === 'external') return null
  const capture = JSON.parse(row.capture) as CaptureV2
  if (target.kind === 'room' || target.kind === 'talk') {
    return capture.rooms.find((r) => r.id === target.roomId)?.name ?? null
  }
  return capture.external.custom_defects?.find((d) => d.id === target.defectId)?.title || null
}

export function createVoice({ db, files, recorder, now, uuid, epoch, changed, queued }: VoiceDeps) {
  const emitter = createEmitter()
  const lock = createMutex()
  let active: { surveyId: string; target: VoiceTarget; seconds: number; level: number; since: number } | null = null
  let timer: ReturnType<typeof setInterval> | undefined

  /** Ends the recording; `keep` false throws it away. Runs inside the lock. */
  async function finish(keep: boolean) {
    const was = active
    if (!was) return
    clearInterval(timer)
    active = null
    emitter.emit()
    const taken = await recorder.stop()
    const slip = was.target.kind === 'talk' && taken.seconds < MIN_TALK_SECONDS
    if (!keep || slip) return files.discard(taken.uri)
    const id = uuid()
    const file = `${id}.m4a`
    // If the copy fails the recording stays where the recorder put it.
    await files.save('voice', file, taken.uri)
    const written = await db.transaction(async (tx) => {
      if (was.since !== epoch()) return false
      await tx.run('INSERT INTO voice (id, survey_id, target, label, file, seconds) VALUES (?, ?, ?, ?, ?, ?)', [
        id,
        was.surveyId,
        stable(was.target),
        await targetLabel(tx, was.surveyId, was.target),
        file,
        Math.round(taken.seconds),
      ])
      await enqueue(tx, was.surveyId, VOICE_SEND, id, uuid(), now())
      return true
    })
    await files.discard(taken.uri).catch(() => {})
    if (!written) return files.remove('voice', file)
    changed()
    queued()
  }

  /**
   * Only what is being recorded now. Asking for the microphone sends the app to the background
   * for a moment, and a stop from that must not wait in line and end the recording it precedes.
   */
  const stop = async () => {
    if (active) await lock(() => finish(true))
  }

  return {
    subscribe: emitter.subscribe,
    active: () => active,
    stop,
    cancel: () => lock(() => finish(false)),

    start: (surveyId: string, target: VoiceTarget) =>
      lock(async (): Promise<'ok' | 'denied' | 'blocked' | 'failed'> => {
        try {
          if (await isReadOnly(db, surveyId)) return 'failed'
          const permission = await recorder.permission()
          if (permission !== 'ok') return permission
          await finish(true)
          await recorder.start()
        } catch {
          return 'failed'
        }
        active = { surveyId, target, seconds: 0, level: 0, since: epoch() }
        timer = setInterval(() => {
          if (!active) return
          const { seconds, level } = recorder.poll()
          active = { ...active, seconds: Math.floor(seconds), level }
          emitter.emit()
          if (seconds >= MAX_SECONDS) void stop().catch(() => {})
        }, TICK_MS)
        emitter.emit()
        return 'ok'
      }),

    async notes(surveyId: string, target: VoiceTarget): Promise<VoiceNote[]> {
      const rows = await db.all<{ id: string; seconds: number; status: VoiceNote['status']; error: string | null }>(
        'SELECT id, seconds, status, error FROM voice WHERE survey_id = ? AND target = ? ORDER BY rowid',
        [surveyId, stable(target)]
      )
      return rows.map((r) => ({ ...r, target, error: r.error ?? undefined }))
    },

    async retry(id: string) {
      await db.transaction(async (tx) => {
        const row = await tx.first<{ survey_id: string }>('SELECT survey_id FROM voice WHERE id = ?', [id])
        if (!row) return
        await tx.run('DELETE FROM outbox WHERE subject = ?', [id])
        await enqueue(tx, row.survey_id, VOICE_SEND, id, uuid(), now())
        await tx.run("UPDATE voice SET status = 'waiting', error = NULL WHERE id = ?", [id])
      })
      changed()
      queued()
    },

    async discard(id: string) {
      const row = await db.transaction(async (tx) => {
        const found = await tx.first<{ file: string }>('SELECT file FROM voice WHERE id = ?', [id])
        await tx.run('DELETE FROM outbox WHERE subject = ?', [id])
        await tx.run('DELETE FROM voice WHERE id = ?', [id])
        return found
      })
      if (row) await files.remove('voice', row.file).catch(() => {})
      changed()
    },
  }
}

export type Voice = ReturnType<typeof createVoice>
