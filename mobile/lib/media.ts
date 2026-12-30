// Photos on the device: adding, editing, annotating and removing.
import { kvGet, kvSet, type Db, type Tx } from './db'
import {
  assertEditable,
  enqueue,
  isReadOnly,
  PHOTO_DELETE,
  PHOTO_ORIGINAL,
  PHOTO_PATCH,
  PHOTO_PUT,
  publicPhotoUrl,
  READ_ONLY,
  type PhotoRow,
} from './repo'
import type {
  AddResult,
  Imaging,
  MediaFiles,
  Photo,
  PhotoTarget,
  PickedAsset,
  Picker,
  Stroke,
  Visibility,
} from './types'

export const UNDO_MS = 10_000
/** A photo's status from what is still queued for it. */
export const QUEUE_STATUS = `CASE WHEN EXISTS (SELECT 1 FROM outbox WHERE subject = photos.id
  AND kind <> '${PHOTO_DELETE}') THEN 'waiting' ELSE 'uploaded' END`
const PENDING = 'pending_camera'

export interface MediaDeps {
  db: Db
  files: MediaFiles
  picker: Picker
  imaging: Imaging
  now: () => number
  uuid: () => string
  /** Changes on sign-out; work started before it must write nothing. */
  epoch: () => number
  changed: () => void
  supabaseUrl: string
}

const getRow = (tx: Tx, id: string) => tx.first<PhotoRow>('SELECT * FROM photos WHERE id = ?', [id])

/** Forgets a photo entirely, returning the files to delete once committed. */
export async function dropPhoto(tx: Tx, row: PhotoRow): Promise<string[]> {
  await tx.run('DELETE FROM outbox WHERE subject = ?', [row.id])
  await tx.run('DELETE FROM photos WHERE id = ?', [row.id])
  return [row.local_uri, row.original_name].filter((f): f is string => !!f)
}

export function createMedia({ db, files, picker, imaging, now, uuid, epoch, changed, supabaseUrl }: MediaDeps) {
  const removeFiles = async (names: string[]) => {
    for (const name of names) await files.remove('photos', name).catch(() => {})
  }

  const write = <T>(since: number, fn: (tx: Tx) => Promise<T>) =>
    db.transaction(async (tx) => (since === epoch() ? fn(tx) : null))

  async function addAsset(surveyId: string, target: PhotoTarget, asset: PickedAsset, since: number) {
    const id = uuid()
    const name = `${id}.jpg`
    let temp: string | undefined
    try {
      const image = await imaging.compress(asset.uri)
      temp = image.uri
      await files.save('photos', name, image.uri)
      const written = await write(since, async (tx) => {
        await tx.run(
          `INSERT INTO photos (id, survey_id, step, category, room_id, local_uri, status, description, width,
             height, taken_at) VALUES (?, ?, ?, ?, ?, ?, 'waiting', ?, ?, ?, ?)`,
          [
            id,
            surveyId,
            target.step,
            target.category,
            target.room_id ?? null,
            name,
            target.description ?? '',
            image.width,
            image.height,
            asset.takenAt ?? new Date(now()).toISOString(),
          ]
        )
        await enqueue(tx, surveyId, PHOTO_PUT, id, uuid(), now())
        return true
      })
      if (!written) throw new Error('Signed out')
      return id
    } catch (err) {
      await removeFiles([name])
      throw err
    } finally {
      if (temp) await files.discard(temp).catch(() => {})
      await files.discard(asset.uri).catch(() => {})
    }
  }

  async function addAssets(surveyId: string, target: PhotoTarget, assets: PickedAsset[], since = epoch()) {
    const ids: string[] = []
    let failed = 0
    // One at a time: decoding several large images together kills low-end phones.
    for (const asset of assets) {
      try {
        ids.push(await addAsset(surveyId, target, asset, since))
        changed()
      } catch {
        failed++
      }
    }
    return { ids, failed }
  }

  async function add(surveyId: string, target: PhotoTarget, source: 'camera' | 'library'): Promise<AddResult> {
    const since = epoch()
    if (await isReadOnly(db, surveyId)) return { status: 'failed', message: READ_ONLY }
    try {
      // Android may kill the app while the camera is open.
      await write(since, (tx) => kvSet(tx, PENDING, JSON.stringify({ surveyId, target })))
      const picked = await picker[source]()
      await write(since, (tx) => kvSet(tx, PENDING, null))
      if (picked.status !== 'picked') return picked
      const { ids, failed } = await addAssets(surveyId, target, picked.assets, since)
      if (!failed) return { status: 'added', ids }
      const what = ids.length ? `${failed} of ${picked.assets.length} photos were not saved` : 'The photo was not saved'
      return { status: 'failed', message: `${what}. Check the phone has free space and try again.` }
    } catch {
      await write(since, (tx) => kvSet(tx, PENDING, null)).catch(() => {})
      return { status: 'failed', message: 'The camera or photo library could not be opened. Try again.' }
    }
  }

  /** A photo known only from the server gets a local row the first time it is changed. */
  async function ensureRow(tx: Tx, surveyId: string, id: string): Promise<PhotoRow | null> {
    const own = await getRow(tx, id)
    if (own) return own
    const survey = await tx.first<{ photos: string | null }>('SELECT photos FROM surveys WHERE id = ?', [surveyId])
    const p = (JSON.parse(survey?.photos ?? '[]') as Photo[]).find((x) => x.id === id)
    if (!p) return null
    await tx.run(
      `INSERT INTO photos (id, survey_id, step, category, room_id, local_uri, status, description, visibility,
         width, height, taken_at, storage_path, sent) VALUES (?, ?, ?, ?, ?, '', 'uploaded', ?, ?, ?, ?, ?, ?, 1)`,
      [
        id,
        surveyId,
        p.step,
        p.category,
        (p.room_id as string) ?? null,
        (p.description as string) ?? '',
        (p.visibility as string) ?? 'customer',
        Number(p.width) || 0,
        Number(p.height) || 0,
        (p.taken_at as string) ?? null,
        (p.storage_path as string) ?? null,
      ]
    )
    return getRow(tx, id)
  }

  const pendingKind = (tx: Tx, id: string, kind: string, unsentOnly = false) =>
    tx.first(`SELECT 1 AS x FROM outbox WHERE subject = ? AND kind = ?${unsentOnly ? ' AND attempts = 0' : ''}`, [
      id,
      kind,
    ])

  async function update(
    surveyId: string,
    id: string,
    patch: { description?: string; visibility?: Visibility; category?: string }
  ) {
    await write(epoch(), async (tx) => {
      await assertEditable(tx, surveyId)
      const row = await ensureRow(tx, surveyId, id)
      if (!row) return
      const next = {
        description: patch.description ?? row.description,
        visibility: patch.visibility ?? row.visibility,
        category: patch.category ?? row.category,
      }
      if (
        next.description === row.description &&
        next.visibility === row.visibility &&
        next.category === row.category
      ) {
        return
      }
      await tx.run('UPDATE photos SET description = ?, visibility = ?, category = ?, meta_dirty = 1 WHERE id = ?', [
        next.description,
        next.visibility,
        next.category,
        id,
      ])
      // A refused change is replaced by this one, not left holding up the lane.
      await tx.run('DELETE FROM outbox WHERE subject = ? AND kind = ? AND blocked_reason IS NOT NULL', [id, PHOTO_PATCH])
      // A pending upload reads the row when it goes, so it carries the change.
      if ((await pendingKind(tx, id, PHOTO_PUT)) || (await pendingKind(tx, id, PHOTO_PATCH, true))) return
      await enqueue(tx, row.survey_id, PHOTO_PATCH, id, uuid(), now())
      await tx.run("UPDATE photos SET status = 'waiting', error = NULL WHERE id = ?", [id])
    })
    changed()
  }

  async function downloadOriginal(row: PhotoRow, name: string) {
    const path = row.storage_path!
    try {
      await files.download(publicPhotoUrl(supabaseUrl, path.replace(/\.jpg$/, '.orig.jpg')), name)
    } catch {
      await files.download(publicPhotoUrl(supabaseUrl, path), name)
    }
  }

  async function annotate(
    surveyId: string,
    id: string,
    strokes: Stroke[]
  ): Promise<{ ok: true } | { ok: false; message: string }> {
    const since = epoch()
    const fail = (message: string) => ({ ok: false as const, message })
    if (await isReadOnly(db, surveyId)) return fail(READ_ONLY)
    const row = await write(since, (tx) => ensureRow(tx, surveyId, id))
    if (!row) return fail('This photo is no longer here.')
    if (!strokes.length && !row.strokes) return { ok: true }

    const original = row.original_name ?? `${id}.orig.jpg`
    const main = `${id}.${uuid().slice(0, 8)}.jpg`
    try {
      if (!row.original_name || !files.exists('photos', original)) {
        // An unmarked local photo is its own original.
        if (row.local_uri && !row.strokes) await files.save('photos', original, files.uri('photos', row.local_uri))
        else await downloadOriginal(row, original)
      }
    } catch {
      await removeFiles(row.original_name ? [] : [original])
      return fail(
        row.local_uri
          ? 'The photo could not be copied. Check the phone has free space.'
          : 'Connect to the internet to draw on this photo.'
      )
    }

    let size = { width: row.width, height: row.height }
    try {
      if (strokes.length) {
        const image = await imaging.flatten(files.uri('photos', original), strokes)
        size = image
        await files.save('photos', main, image.uri)
        await files.discard(image.uri).catch(() => {})
      } else {
        await files.save('photos', main, files.uri('photos', original))
      }
      const saved = await write(since, async (tx) => {
        const current = await getRow(tx, id)
        if (!current || (await isReadOnly(tx, surveyId))) return null
        await tx.run(
          `UPDATE photos SET local_uri = ?, original_name = ?, strokes = ?, width = ?, height = ?,
             status = 'waiting', error = NULL WHERE id = ?`,
          [main, original, strokes.length ? JSON.stringify(strokes) : null, size.width, size.height, id]
        )
        // Replaces any pending upload; the untouched original always goes first.
        await tx.run('DELETE FROM outbox WHERE subject = ? AND kind IN (?, ?)', [id, PHOTO_PUT, PHOTO_ORIGINAL])
        await tx.run('DELETE FROM outbox WHERE subject = ? AND blocked_reason IS NOT NULL', [id])
        await enqueue(tx, current.survey_id, PHOTO_ORIGINAL, id, uuid(), now())
        await enqueue(tx, current.survey_id, PHOTO_PUT, id, uuid(), now())
        return current
      })
      if (!saved) throw new Error('Photo removed')
      if (saved.local_uri && saved.local_uri !== original) await removeFiles([saved.local_uri])
    } catch {
      await removeFiles([main])
      return fail('The drawing could not be saved. Check the phone has free space and try again.')
    }
    changed()
    return { ok: true }
  }

  async function remove(surveyId: string, id: string) {
    await write(epoch(), async (tx) => {
      await assertEditable(tx, surveyId)
      const row = await ensureRow(tx, surveyId, id)
      if (!row || row.deleted_at !== null) return
      await tx.run('UPDATE photos SET deleted_at = ? WHERE id = ?', [now(), id])
      // `sent` is raised before the first upload, so false means nothing can be on the server.
      if (row.sent) await enqueue(tx, row.survey_id, PHOTO_DELETE, id, uuid(), now())
    })
    changed()
  }

  async function restore(id: string) {
    await write(epoch(), async (tx) => {
      const sending = await tx.first('SELECT 1 AS x FROM outbox WHERE subject = ? AND kind = ? AND attempts > 0', [
        id,
        PHOTO_DELETE,
      ])
      if (sending) return
      const row = await getRow(tx, id)
      if (row) await assertEditable(tx, row.survey_id)
      await tx.run('DELETE FROM outbox WHERE subject = ? AND kind = ?', [id, PHOTO_DELETE])
      await tx.run('UPDATE photos SET deleted_at = NULL WHERE id = ?', [id])
    })
    changed()
  }

  async function retry(id: string) {
    await write(epoch(), async (tx) => {
      await tx.run('UPDATE outbox SET blocked_reason = NULL, next_attempt_at = 0 WHERE subject = ?', [id])
      await tx.run(`UPDATE photos SET error = NULL, status = ${QUEUE_STATUS} WHERE id = ?`, [id])
    })
    changed()
  }

  /** Photos removed before they were ever sent, once undo has passed. */
  async function purge() {
    const names = await write(epoch(), async (tx) => {
      const gone = await tx.all<PhotoRow>('SELECT * FROM photos WHERE sent = 0 AND deleted_at <= ?', [now() - UNDO_MS])
      const out: string[] = []
      for (const row of gone) out.push(...(await dropPhoto(tx, row)))
      return out
    })
    await removeFiles(names ?? [])
  }

  return {
    add,
    update,
    annotate,
    remove,
    restore,
    retry,
    purge,

    /** At launch, before anything else touches files. */
    async startup() {
      await db.run("UPDATE photos SET status = 'waiting' WHERE status = 'uploading'")
      await db.run("UPDATE voice SET status = 'waiting' WHERE status = 'sending'")
      await purge()
      const photos = await db.all<PhotoRow>('SELECT * FROM photos')
      const voice = await db.all<{ file: string }>('SELECT file FROM voice')
      const used = {
        photos: new Set(photos.flatMap((p) => [p.local_uri, p.original_name])),
        voice: new Set<string | null>(voice.map((v) => v.file)),
      }
      for (const kind of ['photos', 'voice'] as const) {
        for (const name of await files.list(kind)) {
          if (!used[kind].has(name)) await files.remove(kind, name).catch(() => {})
        }
      }
    },

    async recoverCamera() {
      const saved = await kvGet(db, PENDING)
      if (!saved) return
      const since = epoch()
      const assets = await picker.pending().catch(() => [])
      const { surveyId, target } = JSON.parse(saved) as { surveyId: string; target: PhotoTarget }
      await write(since, (tx) => kvSet(tx, PENDING, null))
      await addAssets(surveyId, target, assets, since)
    },
  }
}

export type Media = ReturnType<typeof createMedia>
