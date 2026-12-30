import { toLegacy, type CaptureRoom, type CaptureV2 } from '@core'
import { MIGRATIONS } from '../lib/db'
import { merge3 } from '../lib/merge'
import { READ_ONLY } from '../lib/repo'
import { wipeLocalData } from '../lib/session'
import { ASSISTANT_TIMEOUT_MS } from '../lib/talk-service'
import { applyTranscript } from '../lib/voice'
import { readyApp, startApp, type TestApp } from './helpers/app'
import { blank } from './helpers/server'
import { openNodeDb, tempDbPath } from './helpers/sqlite'

const SAID = 'front wall is damp reading twenty eight just off the floor'

const room = {
  id: 'r1',
  name: 'Kitchen',
  floor_level: 'ground',
  shape: {},
  walls: [
    {
      id: 'w1',
      side: 'front',
      label: 'Front wall',
      length_m: 4,
      affected: [],
      has_wallpaper: false,
      radiators: 0,
      sockets: 0,
      readings: [],
    },
  ],
  issues: ['damp'],
  findings: {},
  work: {},
} as unknown as CaptureRoom

const reading = { kind: 'reading', roomId: 'r1', wallId: 'w1', height_m: 0.1, value: 28, quote: 'reading twenty eight' }
const wallIssue = { kind: 'wall_issue', roomId: 'r1', wallId: 'w1', issue: 'damp', quote: 'front wall is damp' }

/** Signed in, with a room that has one wall, all sent. */
async function withRoom() {
  const app = await readyApp()
  await app.repo.saveCapture('s1', (c) => ({ ...c, rooms: [room] }))
  await app.sync.run()
  app.server.transcript = SAID
  app.server.proposals = [reading, wallIssue]
  return app
}

/** null = the whole property. */
async function say(app: TestApp, roomId: string | null = 'r1') {
  expect(await app.voice.start('s1', { kind: 'talk', roomId: roomId ?? undefined })).toBe('ok')
  await app.voice.stop()
}

const capture = async (app: TestApp) => (await app.repo.getSurvey('s1'))!.capture!
const pending = async (app: TestApp, roomId: string | null = 'r1') =>
  (await app.talk.state('s1', roomId ?? undefined)).proposals
const phase = async (app: TestApp) => (await app.talk.state('s1', 'r1')).phase
const ids = async (app: TestApp) => (await pending(app)).map((p) => p.id)
const count = async (app: TestApp, table: string) =>
  (await app.db.first<{ n: number }>(`SELECT COUNT(*) AS n FROM ${table}`))!.n
const stored = async (app: TestApp) => ({
  capture: (await app.db.first<{ capture: string }>("SELECT capture FROM surveys WHERE id = 's1'"))!.capture,
  outbox: (await app.outbox()).map((r) => r.payload),
})

async function proposed() {
  const app = await withRoom()
  await say(app)
  await app.sync.run()
  return app
}

test('nothing suggested reaches the capture until it is accepted', async () => {
  const app = await withRoom()
  const before = await stored(app)
  const costed = toLegacy(await capture(app))
  await say(app)
  await app.sync.run()

  const cards = await pending(app)
  expect(cards.map((c) => c.proposal.kind)).toEqual(['reading', 'wall_issue', 'note'])
  expect(cards[2].proposal).toMatchObject({ kind: 'note', roomId: 'r1', text: SAID, quote: SAID })
  const untouched = async () => {
    expect(await stored(app)).toEqual(before)
    expect(toLegacy(await capture(app))).toEqual(costed)
    expect(app.server.surveys.get('s1')!.capture.rooms[0].walls[0].readings).toEqual([])
  }
  await untouched()
  expect(await count(app, 'voice')).toBe(0)
  expect(app.device.all()).toEqual([])
  expect(app.server.extracts).toEqual([{ survey_id: 's1', transcript: SAID, room: expect.objectContaining({ id: 'r1' }) }])

  expect(await app.talk.accept('s1', [cards[0].id])).toEqual({ added: 1, skipped: 0 })
  // Control: the same check must now fail.
  await expect(untouched()).rejects.toThrow()
  const [wall] = (await capture(app)).rooms[0].walls
  expect(wall.readings).toEqual([expect.objectContaining({ value: 28, height_m: 0.1, source: 'ai' })])
  // Only the one that was accepted.
  expect(wall.affected).toEqual([])
  expect((await capture(app)).rooms[0].notes).toBeUndefined()
  expect(await ids(app)).toEqual([cards[1].id, cards[2].id])
})

test('accepting twice adds once, and dismiss removes', async () => {
  const app = await proposed()
  const all = await ids(app)
  const [one, two] = await Promise.all([app.talk.accept('s1', all), app.talk.accept('s1', all)])
  expect(one).toEqual({ added: 3, skipped: 0 })
  expect(two).toEqual({ added: 0, skipped: 0 })
  const [kitchen] = (await capture(app)).rooms
  expect(kitchen.walls[0].readings).toHaveLength(1)
  expect(kitchen.notes).toBe(SAID)

  await say(app)
  app.server.proposals = [{ ...reading, value: 31 }]
  await app.sync.run()
  // The words are already in the notes, so only the new reading is offered.
  expect((await pending(app)).map((p) => p.proposal.kind)).toEqual(['reading'])
  await app.talk.dismiss('s1', await ids(app))
  expect(await pending(app)).toEqual([])
})

test('a wall removed before accepting is skipped, and its cards disappear', async () => {
  const app = await proposed()
  const all = await ids(app)
  await app.repo.saveCapture('s1', (c) => ({ ...c, rooms: [{ ...c.rooms[0], walls: [] }] }))
  expect((await pending(app)).map((p) => p.proposal.kind)).toEqual(['note'])
  expect(await app.talk.accept('s1', all)).toEqual({ added: 1, skipped: 2 })
  expect(await count(app, 'proposals')).toBe(0)
})

test('the same change said twice is offered once, and a replay adds no duplicates', async () => {
  const app = await proposed()
  await say(app)
  await app.sync.run()
  expect((await pending(app)).map((p) => p.proposal.kind)).toEqual(['reading', 'wall_issue', 'note'])
})

test('a long recording is offered whole, as several notes', async () => {
  const app = await withRoom()
  app.server.transcript = 'damp everywhere '.repeat(300).trim()
  app.server.proposals = []
  await say(app)
  await app.sync.run()
  expect((await pending(app)).map((p) => p.proposal.kind)).toEqual(['note', 'note'])
})

test('the whole property is sent its work, and its cards are its own', async () => {
  const app = await withRoom()
  app.server.proposals = []
  await say(app, null)
  await app.sync.run()
  expect(app.server.extracts[0]).toEqual({ survey_id: 's1', transcript: SAID, property_works: expect.any(Object) })
  expect(await pending(app, null)).toHaveLength(1)
  expect(await pending(app, 'r1')).toEqual([])
  expect(await app.talk.counts('s1')).toEqual([{ roomId: undefined, count: 1 }])
})

describe('when suggestions are not available', () => {
  const cases: [string, (app: TestApp) => void][] = [
    ['503', (app) => (app.server.failExtract = 503)],
    ['404', (app) => (app.server.failExtract = 404)],
    ['a malformed reply', (app) => (app.server.extractBody = { nonsense: true })],
  ]
  test.each(cases)('%s: the words go into the notes and the submit still completes', async (_name, break_) => {
    const app = await withRoom()
    break_(app)
    const fallback = jest.fn()
    app.sync.onFallback(fallback)
    app.server.offline = true
    await say(app)
    await app.repo.submit('s1')
    // Queued for submit: extract is not even asked.
    await app.repo.withdraw('s1')
    app.server.offline = false
    await app.sync.syncNow()
    expect(fallback).toHaveBeenCalledTimes(1)
    expect((await capture(app)).rooms[0].notes).toBe(SAID)
    expect(app.server.extracts).toHaveLength(1)
    expect(await count(app, 'proposals')).toBe(0)
    expect(await app.repo.pendingCount()).toBe(0)
    expect(app.device.all()).toEqual([])

    await app.repo.submit('s1')
    await app.sync.syncNow()
    expect(app.server.submitted).toBe(1)
    expect(app.server.surveys.get('s1')!.capture.rooms[0].notes).toBe(SAID)
  })
})

test('a 401 from extract expires the session and keeps the words', async () => {
  const app = await withRoom()
  app.server.hold = (url) => {
    if (url.endsWith('/extract')) {
      app.server.rejectAccess = true
    }
  }
  await say(app)
  await app.sync.run()
  expect(app.session.state().status).toBe('expired')
  expect(await app.db.first('SELECT transcript FROM voice')).toEqual({ transcript: SAID })
  expect(await phase(app)).toBe('waiting')
})

test('offline: saved, then offered once when the signal returns, transcribed once', async () => {
  const app = await withRoom()
  app.server.offline = true
  app.signal.offline = true
  await say(app)
  await app.sync.run()
  expect(await phase(app)).toBe('waiting')
  app.server.offline = false
  app.signal.offline = false
  // Still waiting after a failed attempt, until it is sent again.
  expect(await phase(app)).toBe('waiting')
  await app.sync.syncNow()
  await app.sync.syncNow()
  expect(app.server.transcribed).toBe(1)
  expect(app.server.extracts).toHaveLength(1)
  expect(await pending(app)).toHaveLength(3)
  expect(await phase(app)).toBe('idle')
})

test('a crash between transcribe and extract does not transcribe again', async () => {
  const first = await withRoom()
  first.server.hold = (url) => {
    if (url.endsWith('/extract')) throw new TypeError('Network request failed')
  }
  await say(first)
  expect(await phase(first)).toBe('thinking')
  await first.sync.run()
  expect(first.server.transcribed).toBe(1)
  expect(await phase(first)).toBe('waiting')
  const { server, file, store, clock, root } = first
  server.hold = null
  await first.db.close()

  const second = await startApp({ server, file, store, clock, root })
  await second.sync.syncNow()
  await second.sync.syncNow()
  expect(server.transcribed).toBe(1)
  expect(await pending(second)).toHaveLength(3)
})

test('a crash while saving the proposals leaves one set after the retry', async () => {
  const app = await withRoom()
  await app.db.exec("CREATE TRIGGER die BEFORE DELETE ON voice BEGIN SELECT RAISE(ABORT, 'died'); END")
  await say(app)
  await app.sync.run()
  expect(await count(app, 'proposals')).toBe(0)
  await app.db.exec('DROP TRIGGER die')
  await app.sync.syncNow()
  await app.sync.syncNow()
  expect(await count(app, 'proposals')).toBe(3)
  expect(app.server.transcribed).toBe(1)
})

test('a room deleted meanwhile keeps the words in the survey comments', async () => {
  const app = await withRoom()
  const fallback = jest.fn()
  app.sync.onFallback(fallback)
  await say(app)
  await app.repo.saveCapture('s1', (c) => ({ ...c, rooms: [] }))
  await app.sync.run()
  expect((await capture(app)).comments).toBe(`Kitchen: ${SAID}`)
  expect(app.server.extracts).toEqual([])
  expect(fallback).not.toHaveBeenCalled()
})

test('submitted meanwhile: the words are added without asking for suggestions', async () => {
  const app = await withRoom()
  await say(app)
  await app.repo.submit('s1')
  await app.sync.syncNow()
  expect(app.server.extracts).toEqual([])
  expect(app.server.submitted).toBe(1)
  expect(app.server.surveys.get('s1')!.capture.rooms[0].notes).toBe(SAID)
})

test('pending cards are hidden while submitted, return on withdraw, and go once sent', async () => {
  const app = await proposed()
  const all = await ids(app)
  await app.repo.submit('s1')
  expect(await pending(app)).toEqual([])
  expect(await app.talk.counts('s1')).toEqual([])
  await expect(app.talk.accept('s1', all)).rejects.toThrow(READ_ONLY)
  expect(await app.voice.start('s1', { kind: 'talk', roomId: 'r1' })).toBe('failed')
  await app.repo.withdraw('s1')
  expect(await ids(app)).toEqual(all)
  await app.repo.submit('s1')
  await app.sync.syncNow()
  expect(app.server.submitted).toBe(1)
  expect(await count(app, 'proposals')).toBe(0)
})

test('a press too short to hold words is thrown away, but only for talking', async () => {
  const app = await withRoom()
  app.device.seconds = 0.4
  await say(app)
  expect(await count(app, 'voice')).toBe(0)
  expect(app.device.all()).toEqual([])
  await app.voice.start('s1', { kind: 'external' })
  await app.voice.stop()
  expect(await count(app, 'voice')).toBe(1)
})

test('nothing heard can be discarded; a refused recording can be retried', async () => {
  const app = await withRoom()
  app.server.transcript = ' '
  await say(app)
  await app.sync.run()
  expect(await phase(app)).toBe('empty')
  await app.talk.discard('s1', 'r1')
  expect(await phase(app)).toBe('idle')

  app.server.failVoice = 415
  app.server.transcript = SAID
  await say(app)
  await app.sync.run()
  expect(await phase(app)).toBe('failed')
  app.server.failVoice = 0
  await app.talk.retry('s1', 'r1')
  await app.sync.run()
  expect(await pending(app)).toHaveLength(3)
})

test('transcripts for talking go to the room, or to the comments', () => {
  const c: CaptureV2 = { ...blank(), rooms: [room] }
  expect(applyTranscript(c, { kind: 'talk', roomId: 'r1' }, 'wet', 'Kitchen').rooms[0].notes).toBe('wet')
  expect(applyTranscript(c, { kind: 'talk' }, 'wet', null).comments).toBe('wet')
})

describe('assistant', () => {
  const tables = async (app: TestApp) =>
    Promise.all(['surveys', 'outbox', 'voice', 'proposals', 'photos', 'kv'].map((t) => app.db.all(`SELECT * FROM ${t}`)))

  test('reading a meter writes nothing and keeps no image', async () => {
    const app = await withRoom()
    const before = await tables(app)
    const image = app.device.temp('pixels')
    expect(await app.talk.readMeter('s1', image)).toEqual({ ok: true, value: 28, confidence: 'high' })
    expect(app.server.meterForms[0].survey_id).toBe('s1')
    app.server.meter = { value: null, unit: '%', confidence: 'low' }
    expect(await app.talk.readMeter('s1', app.device.temp('x'))).toEqual({ ok: true, value: null, confidence: 'low' })
    app.server.failMeter = 503
    expect(await app.talk.readMeter('s1', app.device.temp('x'))).toEqual({ ok: false, reason: 'unavailable' })
    app.server.failMeter = 0
    app.server.offline = true
    expect(await app.talk.readMeter('s1', app.device.temp('x'))).toEqual({ ok: false, reason: 'offline' })
    app.signal.offline = true
    expect(await app.talk.readMeter('s1', app.device.temp('x'))).toEqual({ ok: false, reason: 'offline' })
    expect(await tables(app)).toEqual(before)
    expect(app.device.all()).toEqual([])
  })

  test('review sends the current capture, and gives up after 25 seconds', async () => {
    const app = await withRoom()
    expect(await app.talk.review('s1')).toEqual({ ok: true, notes: app.server.notes })
    expect(app.server.reviews[0].capture.rooms[0].id).toBe('r1')
    app.server.failReview = 503
    expect(await app.talk.review('s1')).toEqual({ ok: false, reason: 'unavailable' })

    app.server.hold = () => new Promise<void>(() => {})
    jest.useFakeTimers()
    try {
      const slow = app.talk.review('s1')
      await jest.advanceTimersByTimeAsync(ASSISTANT_TIMEOUT_MS)
      expect(await slow).toEqual({ ok: false, reason: 'unavailable' })
    } finally {
      jest.useRealTimers()
    }
  })
})

test('upgrading keeps what was saved, and signing out wipes the new table', async () => {
  const file = tempDbPath()
  const old = await openNodeDb(file, MIGRATIONS.slice(0, -1))
  await old.run("INSERT INTO voice (id, survey_id, target, file, seconds) VALUES ('v1', 's1', '{}', 'v1.m4a', 3)")
  await old.close()
  const db = await openNodeDb(file)
  expect(await db.first('SELECT id, transcript FROM voice')).toEqual({ id: 'v1', transcript: null })
  await db.run("INSERT INTO proposals VALUES ('p', 's1', NULL, 0, '{}', 0)")
  await wipeLocalData(db, { wipeAll: async () => {} })
  expect(await db.all('SELECT * FROM proposals')).toEqual([])
})

test('a mark for what was said never lands on a number typed by hand', () => {
  const at = (value: number, source?: 'ai') => ({ readings: [{ id: 'x', value, source }] })
  // Typed here while the other side accepted a suggestion.
  expect(merge3(at(20), at(30), at(28, 'ai')).readings[0]).toEqual({ id: 'x', value: 30 })
  // Typed over an accepted value.
  expect(merge3(at(28, 'ai'), at(30), at(28, 'ai')).readings[0].source).toBeUndefined()
  expect(merge3(at(20), at(28, 'ai'), at(20)).readings[0].source).toBe('ai')
  const work = (n: number, s: string) => ({ values: { n }, source: { n: s } })
  expect(merge3(work(1, 'surveyor'), work(3, 'surveyor'), work(2, 'ai')).source.n).toBe('surveyor')
})
