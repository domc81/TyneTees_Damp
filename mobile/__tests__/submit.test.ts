import type { CaptureV2 } from '@core'
import { MIGRATIONS } from '../lib/db'
import { UNDO_MS } from '../lib/media'
import { READ_ONLY } from '../lib/repo'
import type { PhotoTarget, VoiceTarget } from '../lib/types'
import { readyApp, startApp, type TestApp } from './helpers/app'
import { openNodeDb, tempDbPath } from './helpers/sqlite'

const front: PhotoTarget = { step: 'site_details', category: 'property_front' }
const outside: VoiceTarget = { kind: 'external' }
const comment = (text: string) => (c: CaptureV2) => ({ ...c, comments: text })
const SUBMIT = 'POST surveys/s1/submit'

const submission = async (app: TestApp) => (await app.repo.getSurvey('s1'))!.submission
const submits = (app: TestApp) => app.server.requests.filter((r) => r === SUBMIT).length
const writes = (app: TestApp) => app.server.requests.filter((r) => !r.startsWith('GET'))

async function addPhoto(app: TestApp) {
  const result = await app.media.add('s1', front, 'camera')
  if (result.status !== 'added') throw new Error(result.status)
  return result.ids[0]
}

async function record(app: TestApp) {
  expect(await app.voice.start('s1', outside)).toBe('ok')
  await app.voice.stop()
}

test('submitted offline: queued, survives a relaunch and is sent once', async () => {
  const first = await readyApp()
  const { server, file, store, clock, root } = first
  server.offline = true
  await first.repo.submit('s1')
  await first.sync.run()
  expect(await submission(first)).toMatchObject({ state: 'waiting', waitingFor: { answers: 1, photos: 0, voice: 0 } })
  await first.db.close()

  const second = await startApp({ server, file, store, clock, root })
  expect((await submission(second)).state).toBe('waiting')
  expect(await second.repo.pendingCount()).toBe(2)
  server.offline = false
  await second.sync.syncNow()
  await second.sync.syncNow()
  expect(writes(second)).toEqual(['PUT surveys/s1', SUBMIT])
  expect((await submission(second)).state).toBe('sent')
  expect(await second.outbox()).toHaveLength(0)
})

test('waits for answers, photo and voice note, including what the transcript adds', async () => {
  const app = await readyApp()
  app.server.offline = true
  await app.repo.saveCapture('s1', comment('typed'))
  await addPhoto(app)
  await record(app)
  await app.repo.submit('s1')
  expect((await submission(app)).waitingFor).toEqual({ answers: 1, photos: 1, voice: 1 })
  app.server.offline = false
  await app.sync.syncNow()
  expect(writes(app)).toEqual([
    'PUT surveys/s1',
    'POST surveys/s1/photos',
    'POST transcribe',
    'PUT surveys/s1',
    SUBMIT,
  ])
  expect(app.server.surveys.get('s1')!.capture.external.notes).toBe(app.server.transcript)
})

test('a photo that has not gone holds the submit back', async () => {
  const app = await readyApp()
  await addPhoto(app)
  app.server.failPhotos = 500
  await app.repo.submit('s1')
  await app.sync.run()
  expect((await app.photos())[0].status).toBe('waiting')
  expect(await submission(app)).toMatchObject({ state: 'waiting', waitingFor: { answers: 0, photos: 1 } })
  expect(submits(app)).toBe(0)
  app.server.failPhotos = 0
  await app.sync.syncNow()
  expect(submits(app)).toBe(1)
})

test('a refused photo leaves it stuck, and retrying the photo releases it', async () => {
  const app = await readyApp()
  const id = await addPhoto(app)
  app.server.failPhotos = 413
  await app.repo.submit('s1')
  await app.sync.run()
  expect(await submission(app)).toMatchObject({ state: 'stuck', reason: 'A photo could not be sent.' })
  expect(submits(app)).toBe(0)
  app.server.failPhotos = 0
  await app.media.retry(id)
  await app.sync.run()
  expect((await submission(app)).state).toBe('sent')
})

test('a failed voice note can be retried or discarded while stuck', async () => {
  for (const release of ['retry', 'discard'] as const) {
    const app = await readyApp()
    await record(app)
    app.server.failVoice = 400
    await app.repo.submit('s1')
    await app.sync.run()
    expect(await submission(app)).toMatchObject({ state: 'stuck', reason: 'A voice note could not be sent.' })
    expect(submits(app)).toBe(0)
    app.server.failVoice = 0
    const [note] = await app.voice.notes('s1', outside)
    await app.voice[release](note.id)
    await app.sync.run()
    expect((await submission(app)).state).toBe('sent')
  }
})

test('a removal is sent before the submit, after the undo period', async () => {
  const app = await readyApp()
  const id = await addPhoto(app)
  await app.sync.run()
  await app.media.remove('s1', id)
  await app.repo.submit('s1')
  await app.sync.run()
  expect(submits(app)).toBe(0)
  app.clock.now += UNDO_MS
  await app.sync.run()
  expect(writes(app).slice(-2)).toEqual([`DELETE surveys/s1/photos/${id}`, SUBMIT])
})

test('a rejection reopens editing, an edit clears it and a resubmit works', async () => {
  const app = await readyApp()
  const checks = [{ id: 'front_photo', severity: 'block' as const, message: 'Take a photo of the front of the property.' }]
  app.server.submitChecks = checks
  await app.repo.submit('s1')
  await app.sync.run()
  expect(await submission(app)).toMatchObject({ state: 'rejected', checks })
  expect(await app.outbox()).toHaveLength(0)

  await app.repo.saveCapture('s1', comment('fixed'))
  expect(await submission(app)).toMatchObject({ state: 'none', checks: [] })

  await app.repo.submit('s1')
  await app.sync.run()
  expect((await submission(app)).state).toBe('rejected')
  await addPhoto(app)
  expect((await submission(app)).state).toBe('none')

  app.server.submitChecks = null
  await app.repo.submit('s1')
  await app.sync.run()
  expect((await submission(app)).state).toBe('sent')
})

test('once sent or waiting, every user edit is refused', async () => {
  const app = await readyApp()
  const id = await addPhoto(app)
  await app.sync.run()

  const refused = async () => {
    await expect(app.repo.saveCapture('s1', comment('late'))).rejects.toThrow(READ_ONLY)
    await expect(app.media.add('s1', front, 'camera')).resolves.toEqual({ status: 'failed', message: READ_ONLY })
    await expect(app.media.update('s1', id, { description: 'late' })).rejects.toThrow(READ_ONLY)
    await expect(app.media.annotate('s1', id, [])).resolves.toEqual({ ok: false, message: READ_ONLY })
    await expect(app.media.remove('s1', id)).rejects.toThrow(READ_ONLY)
    await expect(app.media.restore(id)).rejects.toThrow(READ_ONLY)
    await expect(app.voice.start('s1', outside)).resolves.toBe('failed')
    expect(await app.photos()).toHaveLength(1)
  }
  app.server.offline = true
  await app.repo.submit('s1')
  await refused()
  app.server.offline = false
  await app.sync.syncNow()
  expect((await submission(app)).state).toBe('sent')
  await refused()
})

test('submitting twice sends once', async () => {
  const app = await readyApp()
  await app.repo.submit('s1')
  await app.repo.submit('s1')
  expect((await app.outbox()).filter((r) => r.kind === 'survey.submit')).toHaveLength(1)
  await app.sync.run()
  await app.repo.submit('s1')
  await app.sync.run()
  expect(submits(app)).toBe(1)
})

test('can be withdrawn while queued, even after a failed attempt, but not in flight', async () => {
  const app = await readyApp()
  app.server.offline = true
  await app.repo.submit('s1')
  await app.sync.run()
  await app.sync.syncNow()
  expect(await app.repo.withdraw('s1')).toBe(true)
  expect(await app.repo.withdraw('s1')).toBe(false)
  await app.repo.saveCapture('s1', comment('more'))
  app.server.offline = false
  await app.sync.syncNow()
  expect(submits(app)).toBe(0)

  let during: unknown
  app.server.hold = async (url) => {
    if (url.endsWith('/submit')) during = [(await submission(app)).state, await app.repo.withdraw('s1')]
  }
  await app.repo.submit('s1')
  await app.sync.syncNow()
  expect(during).toEqual(['sending', false])
  expect((await submission(app)).state).toBe('sent')
})

test('a conflict while waiting sends the merged answers first', async () => {
  const app = await readyApp()
  app.server.offline = true
  await app.repo.saveCapture('s1', comment('mine'))
  await app.repo.submit('s1')
  await app.sync.run()
  app.server.edit('s1', (c) => c.limitations.push('theirs'))
  app.server.offline = false
  await app.sync.syncNow()
  expect(writes(app)).toEqual(['PUT surveys/s1', 'PUT surveys/s1', SUBMIT])
  expect(app.server.surveys.get('s1')!.capture).toMatchObject({ comments: 'mine', limitations: ['theirs'] })
})

test('server errors are retried; a refusal is stuck until retried', async () => {
  const app = await readyApp()
  app.server.failSubmit = 503
  await app.repo.submit('s1')
  await app.sync.run()
  expect((await submission(app)).state).toBe('waiting')
  app.server.failSubmit = 403
  await app.sync.syncNow()
  expect(await submission(app)).toMatchObject({ state: 'stuck', reason: expect.stringContaining('no longer allowed') })
  app.server.failSubmit = 0
  await app.sync.syncNow({ retryBlocked: true })
  expect((await submission(app)).state).toBe('sent')
  expect(submits(app)).toBe(3)
})

test('reopened by the office: a pull makes it editable again', async () => {
  const app = await readyApp()
  await app.repo.submit('s1')
  await app.sync.run()
  const stored = app.server.surveys.get('s1')!
  stored.job = { ...stored.job, survey_completed: false }
  await app.sync.syncNow()
  expect((await submission(app)).state).toBe('none')
  await expect(app.repo.saveCapture('s1', comment('again'))).resolves.toMatchObject({ comments: 'again' })
})

test('each waiting submit counts as one unsent item', async () => {
  const app = await readyApp(['s1', 's2'])
  app.server.offline = true
  await app.repo.submit('s1')
  await app.repo.submit('s2')
  // A capture write and a submit for each.
  expect(await app.repo.pendingCount()).toBe(4)
})

test('an existing install gains the new column with its data intact', async () => {
  const file = tempDbPath()
  const old = await openNodeDb(file, MIGRATIONS.slice(0, 2))
  await old.run(`INSERT INTO surveys (id, job, capture) VALUES ('s1', '{}', '{"kept":1}')`)
  await old.close()
  const db = await openNodeDb(file)
  expect(await db.first('SELECT capture, submit_checks FROM surveys')).toEqual({ capture: '{"kept":1}', submit_checks: null })
})
