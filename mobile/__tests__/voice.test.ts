import type { CaptureV2 } from '@core'
import { applyTranscript, MAX_SECONDS } from '../lib/voice'
import { readyApp, startApp, type TestApp } from './helpers/app'
import { blank } from './helpers/server'

const external = { kind: 'external' } as const

async function record(app: TestApp) {
  expect(await app.voice.start('s1', external)).toBe('ok')
  await app.voice.stop()
}
const notes = async (app: TestApp) => (await app.repo.getSurvey('s1'))!.capture!.external.notes

test('a transcript is added to the notes and the raw record, once, then sent', async () => {
  const app = await readyApp()
  await record(app)
  expect(app.device.recording).toBe(false)
  await app.sync.run()
  await app.sync.run()
  expect(await notes(app)).toBe('damp by the window')
  expect(app.server.surveys.get('s1')!.capture.external.raw_notes).toBe('damp by the window')
  expect(await app.voice.notes('s1', external)).toEqual([])
  expect(app.device.all()).toEqual([])
})

test('a crash between the reply and the save applies the transcript exactly once', async () => {
  const first = await readyApp()
  await record(first)
  // The save fails after the server has answered, as if the app had died there.
  await first.db.exec("CREATE TRIGGER die BEFORE UPDATE OF capture ON surveys BEGIN SELECT RAISE(ABORT, 'died'); END")
  await first.sync.run()
  expect(first.server.transcribed).toBe(1)
  expect(await notes(first)).toBeUndefined()
  await first.db.exec('DROP TRIGGER die')
  const { server, file, store, clock, root } = first
  await first.db.close()

  const second = await startApp({ server, file, store, clock, root })
  await second.sync.syncNow()
  await second.sync.syncNow()
  expect(server.transcribed).toBe(2)
  expect(await notes(second)).toBe('damp by the window')
})

test('a failed or empty transcription keeps the audio', async () => {
  const app = await readyApp()
  app.server.failVoice = 415
  await record(app)
  await app.sync.run()
  const [note] = await app.voice.notes('s1', external)
  expect(note).toMatchObject({ status: 'failed', seconds: 4 })
  expect(app.device.all()).toHaveLength(1)

  app.server.failVoice = 0
  app.server.transcript = ' '
  await app.voice.retry(note.id)
  await app.sync.run()
  expect((await app.voice.notes('s1', external))[0].status).toBe('empty')
  expect(app.device.all()).toHaveLength(1)
  expect(await app.repo.pendingCount()).toBe(0)
  await app.voice.discard(note.id)
  expect(app.device.all()).toEqual([])
})

test('permission results, cancel, and the five minute limit', async () => {
  const app = await readyApp()
  app.device.micPermission = 'blocked'
  expect(await app.voice.start('s1', external)).toBe('blocked')
  app.device.micPermission = 'ok'
  await app.voice.start('s1', external)
  await app.voice.cancel()
  expect(app.device.all()).toEqual([])

  app.device.seconds = MAX_SECONDS
  await app.voice.start('s1', external)
  await new Promise((r) => setTimeout(r, 600))
  expect(app.device.recording).toBe(false)
  expect(await app.voice.notes('s1', external)).toHaveLength(1)
})

test('the app going to the background while it asks for the microphone does not end the recording', async () => {
  const app = await readyApp()
  app.device.whileAsking = () => void app.voice.stop()
  expect(await app.voice.start('s1', external)).toBe('ok')
  await new Promise((r) => setTimeout(r, 50))
  expect(app.device.recording).toBe(true)
  expect(await app.voice.notes('s1', external)).toEqual([])
  await app.voice.stop()
  expect(await app.voice.notes('s1', external)).toHaveLength(1)
})

test('text for a room that has gone is kept in the survey comments', () => {
  const capture: CaptureV2 = { ...blank(), comments: 'earlier' }
  const out = applyTranscript(capture, { kind: 'room', roomId: 'gone' }, 'wet floor', 'Kitchen')
  expect(out.comments).toBe('earlier\nKitchen: wet floor')
})
