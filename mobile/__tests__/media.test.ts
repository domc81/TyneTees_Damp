import type { CaptureV2 } from '@core'
import fs from 'fs'
import { MIGRATIONS } from '../lib/db'
import { UNDO_MS } from '../lib/media'
import type { PhotoTarget, Stroke } from '../lib/types'
import { readyApp, startApp, type TestApp } from './helpers/app'
import { openNodeDb, tempDbPath } from './helpers/sqlite'

const front: PhotoTarget = { step: 'site_details', category: 'property_front' }
const arrow: Stroke = { tool: 'arrow', colour: 'red', width: 0.01, points: [{ x: 0, y: 0 }, { x: 0.5, y: 0.5 }] }
const comment = (text: string) => (c: CaptureV2) => ({ ...c, comments: text })

async function addPhoto(app: TestApp) {
  const result = await app.media.add('s1', front, 'camera')
  if (result.status !== 'added') throw new Error(result.status)
  return result.ids[0]
}

test('answers sync while a photo upload keeps failing', async () => {
  const app = await readyApp()
  await addPhoto(app)
  app.server.failPhotos = 500
  await app.repo.saveCapture('s1', comment('first'))
  await app.sync.run()
  await app.repo.saveCapture('s1', comment('second'))
  await app.sync.run()
  expect(app.server.surveys.get('s1')!.capture.comments).toBe('second')
  expect((await app.photos())[0].status).toBe('waiting')
  expect(await app.repo.pendingCount()).toBe(1)
})

test('a rejected survey does not strand photos, and a refused photo can be retried', async () => {
  const app = await readyApp()
  app.server.failPut.s1 = 403
  await app.repo.saveCapture('s1', comment('x'))
  const id = await addPhoto(app)
  await app.sync.run()
  expect(app.server.photos.has(id)).toBe(true)

  app.server.failPhotos = 413
  await app.media.update('s1', id, { description: 'big' })
  await app.sync.run()
  expect((await app.photos())[0]).toMatchObject({ status: 'failed', error: expect.stringContaining('too large') })
  app.server.failPhotos = 0
  await app.media.retry(id)
  await app.sync.run()
  expect((await app.photos())[0].status).toBe('uploaded')
  expect(app.server.photos.get(id)!.meta.description).toBe('big')
})

test('a refused removal brings the photo back and leaves nothing stuck', async () => {
  const app = await readyApp()
  const id = await addPhoto(app)
  await app.sync.run()
  await app.media.remove('s1', id)
  app.server.failPhotos = 403
  app.clock.now += UNDO_MS
  await app.sync.run()
  expect((await app.photos())[0]).toMatchObject({ id, status: 'failed' })
  expect(await app.outbox()).toHaveLength(0)
  await app.media.retry(id)
  expect((await app.photos())[0].status).toBe('uploaded')
})

test('an offline photo survives a relaunch and is sent once', async () => {
  const first = await readyApp()
  first.server.offline = true
  const id = await addPhoto(first)
  await first.sync.run()
  await first.db.close()
  const { server, file, store, clock, root } = first

  const second = await startApp({ server, file, store, clock, root })
  expect((await second.photos())[0]).toMatchObject({ id, status: 'waiting', width: 1920 })
  server.offline = false
  await second.sync.syncNow()
  await second.sync.syncNow()
  expect(server.log).toEqual([`main ${id}`])
  expect((await second.photos())[0].status).toBe('uploaded')
  expect(fs.existsSync((await second.photos())[0].uri)).toBe(true)
  expect(second.device.all()).toEqual([`${id}.jpg`])
})

test('a caption changed before upload goes with it; changed during upload it is sent after', async () => {
  const app = await readyApp()
  const early = await addPhoto(app)
  await app.media.update('s1', early, { description: 'before' })
  await app.sync.run()
  expect(app.server.log).toEqual([`main ${early}`])
  expect(app.server.photos.get(early)!.meta.description).toBe('before')

  const late = await addPhoto(app)
  app.server.hold = async (url, method) => {
    if (method !== 'POST' || !url.endsWith('/photos')) return
    app.server.hold = null
    // The form is already built, so this edit misses the upload.
    await app.media.update('s1', late, { description: 'during' })
  }
  await app.sync.run()
  expect(app.server.photos.get(late)!.meta.description).toBe('during')
  expect(app.server.log.slice(1)).toEqual([`main ${late}`, `PATCH ${late}`])
  expect(await app.outbox()).toHaveLength(0)
})

test('delete can be undone within the grace period, and is sent after it', async () => {
  const app = await readyApp()
  const id = await addPhoto(app)
  await app.sync.run()
  await app.media.remove('s1', id)
  expect(await app.photos()).toEqual([])
  await app.sync.syncNow()
  expect(app.server.photos.has(id)).toBe(true)
  await app.media.restore(id)
  expect(await app.photos()).toHaveLength(1)
  expect(await app.outbox()).toHaveLength(0)

  await app.media.remove('s1', id)
  app.clock.now += UNDO_MS
  await app.sync.run()
  expect(app.server.log.at(-1)).toBe(`DELETE ${id}`)
  expect(app.server.photos.has(id)).toBe(false)
  expect(await app.photos()).toEqual([])
  expect(app.device.all()).toEqual([])
  expect(await app.repo.pendingCount()).toBe(0)
})

test('a photo removed before it was ever sent sends nothing', async () => {
  const app = await readyApp()
  const id = await addPhoto(app)
  await app.media.remove('s1', id)
  await app.sync.run()
  app.clock.now += UNDO_MS
  await app.media.purge()
  await app.sync.run()
  expect(app.server.log).toEqual([])
  expect(app.device.all()).toEqual([])
  expect(await app.outbox()).toHaveLength(0)
})

test('an annotated photo sends the original then the flattened file, and can be undone', async () => {
  const app = await readyApp()
  const id = await addPhoto(app)
  expect(await app.media.annotate('s1', id, [arrow])).toEqual({ ok: true })
  await app.sync.run()
  expect(app.server.log).toEqual([`original ${id}`, `main ${id}`])
  const sent = app.server.photos.get(id)!
  expect(sent.file).not.toBe(sent.original)
  const [view] = await app.photos()
  expect(view.strokes).toEqual([arrow])
  expect(view.originalUri).toContain('.orig.jpg')

  expect(await app.media.annotate('s1', id, [])).toEqual({ ok: true })
  await app.sync.run()
  expect(app.server.photos.get(id)!.file).toBe(sent.original)
  expect((await app.photos())[0].strokes).toEqual([])
})

test('annotating after upload, or a server-only photo offline', async () => {
  const app = await readyApp()
  const id = await addPhoto(app)
  await app.sync.run()
  await app.media.annotate('s1', id, [arrow])
  await app.sync.run()
  expect(app.server.log).toEqual([`main ${id}`, `original ${id}`, `main ${id}`])
  expect(app.server.photos.get(id)!.file).toBe('small:pixels+1')

  app.server.photos.set('theirs-1234', {
    file: 'x',
    meta: { id: 'theirs-1234', survey_id: 's1', step: 'site_details', category: 'c', storage_path: 's1/site_details/theirs-1234.jpg' },
  })
  await app.sync.downloadSurvey('s1')
  expect((await app.photos()).map((p) => p.id)).toContain('theirs-1234')
  expect(await app.media.annotate('s1', 'theirs-1234', [arrow])).toEqual({
    ok: false,
    message: expect.stringContaining('internet'),
  })
})

test('a photo deleted elsewhere disappears after the next download', async () => {
  const app = await readyApp()
  const id = await addPhoto(app)
  await app.sync.run()
  app.server.photos.delete(id)
  app.clock.now += 1000
  await app.sync.downloadSurvey('s1')
  expect(await app.photos()).toEqual([])
})

test('camera denied, cancelled, and recovery after Android kills the app', async () => {
  const app = await readyApp()
  app.device.camera.permission = false
  expect(await app.media.add('s1', front, 'camera')).toEqual({ status: 'denied', canAskAgain: false })
  app.device.camera.permission = true
  app.device.camera.cancel = true
  expect(await app.media.add('s1', front, 'camera')).toEqual({ status: 'cancelled' })

  app.device.camera.killed = true
  void app.media.add('s1', front, 'camera')
  await new Promise((r) => setTimeout(r, 20))
  const { server, file, store, clock, root } = app
  await app.db.close()

  const next = await startApp({ server, file, store, clock, root })
  next.device.camera.pending = [{ uri: next.device.temp('recovered') }]
  await next.media.recoverCamera()
  await next.media.recoverCamera()
  expect(await next.photos()).toEqual([expect.objectContaining(front)])
})

test('a write that fails says so and leaves no row or file', async () => {
  const app = await readyApp()
  app.device.state.full = true
  expect(await app.media.add('s1', front, 'camera')).toEqual({
    status: 'failed',
    message: expect.stringContaining('free space'),
  })
  expect(await app.photos()).toEqual([])
  expect(await app.outbox()).toHaveLength(0)
  expect(app.device.all()).toEqual([])
})

test('data from the first version of the app migrates and still sends', async () => {
  const seed = await readyApp()
  await seed.repo.saveCapture('s1', comment('from v1'))
  const [row] = await seed.outbox()
  const survey = await seed.db.first<any>('SELECT * FROM surveys')
  const kv = await seed.db.all<{ key: string; value: string }>('SELECT * FROM kv')

  const file = tempDbPath()
  const old = await openNodeDb(file, MIGRATIONS.slice(0, 1))
  const insert = (table: string, data: Record<string, any>) =>
    old.run(
      `INSERT INTO ${table} (${Object.keys(data)}) VALUES (${Object.keys(data).map(() => '?')})`,
      Object.values(data)
    )
  const { submit_checks: _checks, ...v1Survey } = survey
  await insert('surveys', v1Survey)
  const { subject: _, ...v1Row } = row
  await insert('outbox', v1Row)
  for (const entry of kv) await insert('kv', entry)
  await old.close()

  const app = await startApp({ server: seed.server, store: seed.store, clock: seed.clock, file })
  expect(await app.db.first('PRAGMA user_version')).toEqual({ user_version: MIGRATIONS.length })
  await app.sync.run()
  expect(app.server.surveys.get('s1')!.capture.comments).toBe('from v1')
})
