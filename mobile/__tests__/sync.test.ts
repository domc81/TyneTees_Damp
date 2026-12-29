import type { CaptureV2 } from '@core'
import { backoffDelay } from '../lib/sync'
import type { FetchLike } from '../lib/types'
import { readyApp, startApp } from './helpers/app'
import { config, fakeServer } from './helpers/server'

const comment = (text: string) => (c: CaptureV2) => ({ ...c, comments: text })
const room = (id: string, name: string) =>
  ({ id, name, floor_level: 'ground', shape: {}, walls: [], issues: [], findings: {}, work: {} }) as never

test('offline proof: a queued change survives a relaunch and is applied exactly once', async () => {
  const first = await readyApp()
  const { server, file, store, clock } = first
  server.offline = true
  await first.repo.saveCapture('s1', comment('damp in hall'))
  await first.sync.run()
  expect(server.applied).toBe(0)
  await first.db.close()

  const second = await startApp({ server, file, store, clock })
  expect(second.session.state().status).toBe('signed_in')
  expect((await second.repo.getSurvey('s1'))!.capture!.comments).toBe('damp in hall')

  // The server applies the PUT but the response is lost, then the app retries.
  server.offline = false
  server.loseResponse = true
  await second.sync.syncNow()
  expect(server.applied).toBe(1)
  expect(await second.outbox()).toHaveLength(1)
  await second.sync.syncNow()
  await second.sync.syncNow()

  expect(server.applied).toBe(1)
  expect(server.puts.at(-1)!.key).toBe(server.puts.at(-2)!.key)
  expect(server.surveys.get('s1')!.capture.comments).toBe('damp in hall')
  expect(await second.outbox()).toHaveLength(0)
})

test('control: without idempotency the same scenario applies twice', async () => {
  // This proves the test above can fail: a new key each attempt and no If-Match.
  const server = fakeServer()
  let n = 0
  const careless: FetchLike = (url, init) => {
    if (init?.method !== 'PUT' || !url.startsWith(config.apiBaseUrl)) return server.fetch(url, init)
    const { 'If-Match': _, ...headers } = init.headers!
    return server.fetch(url, { ...init, headers: { ...headers, 'Idempotency-Key': `new-${n++}` } })
  }
  const app = await readyApp(['s1'], { server, fetch: careless })
  await app.repo.saveCapture('s1', comment('x'))
  server.loseResponse = true
  await app.sync.syncNow()
  await app.sync.syncNow()
  expect(server.applied).toBe(2)
})

test('edits coalesce until sent; a sent row is frozen', async () => {
  const app = await readyApp()
  await app.repo.saveCapture('s1', comment('a'))
  await app.repo.saveCapture('s1', comment('b'))
  expect(await app.outbox()).toHaveLength(1)

  app.server.offline = true
  await app.sync.run()
  const [sent] = await app.outbox()
  await app.repo.saveCapture('s1', comment('c'))
  const rows = await app.outbox()
  expect(rows).toHaveLength(2)
  expect(rows[0]).toMatchObject({ key: sent.key, payload: sent.payload, attempts: 1 })
})

test('backoff waits, doubles, is capped, and a manual sync resets it', async () => {
  expect([1, 2, 3, 20].map((n) => backoffDelay(n, 0.5))).toEqual([2000, 4000, 8000, 300000])
  const app = await readyApp()
  await app.repo.saveCapture('s1', comment('a'))
  app.server.failPut.s1 = 503
  await app.sync.run()
  await app.sync.run()
  expect(app.server.puts).toHaveLength(1)
  app.clock.now += 2001
  await app.sync.run()
  expect(app.server.puts).toHaveLength(2)
  await app.sync.syncNow()
  expect(app.server.puts).toHaveLength(3)
  // A clock moved back does not strand the queue.
  app.clock.now -= 86_400_000
  await app.sync.run()
  expect(app.server.puts).toHaveLength(4)
})

test("409 merge keeps both sides' edits", async () => {
  const app = await readyApp()
  await app.repo.saveCapture('s1', (c) => ({ ...c, comments: 'mine', rooms: [room('r-local', 'Hall')] }))
  app.server.edit('s1', (c) => {
    c.site.approx_build_year = '1930s'
    c.rooms.push(room('r-server', 'Kitchen'))
  })
  await app.sync.run()

  const server = app.server.surveys.get('s1')!.capture
  expect(server.comments).toBe('mine')
  expect(server.site.approx_build_year).toBe('1930s')
  expect(server.rooms.map((r) => r.id)).toEqual(['r-server', 'r-local'])
  expect((await app.repo.getSurvey('s1'))!.capture).toEqual(server)
  expect(app.server.puts[1].key).not.toBe(app.server.puts[0].key)
  expect(await app.outbox()).toHaveLength(0)
})

test('a replayed response carrying later server changes does not get overwritten', async () => {
  const app = await readyApp()
  await app.repo.saveCapture('s1', comment('first'))
  app.server.loseResponse = true
  await app.sync.run()
  app.server.edit('s1', (c) => void (c.site.approx_build_year = '1950s'))
  await app.repo.saveCapture('s1', (c) => ({ ...c, limitations: ['loft'] }))
  await app.sync.syncNow()

  const server = app.server.surveys.get('s1')!.capture
  expect(server).toMatchObject({ comments: 'first', limitations: ['loft'], site: { approx_build_year: '1950s' } })
  expect(await app.outbox()).toHaveLength(0)
})

test('an edit made while a PUT is in flight is kept and sent afterwards', async () => {
  const app = await readyApp()
  await app.repo.saveCapture('s1', comment('one'))
  app.server.hold = async (_url, method) => {
    if (method !== 'PUT') return
    app.server.hold = null
    await app.repo.saveCapture('s1', (c) => ({ ...c, limitations: ['during flight'] }))
  }
  await app.sync.run()
  expect(app.server.applied).toBe(2)
  expect(app.server.surveys.get('s1')!.capture).toMatchObject({ comments: 'one', limitations: ['during flight'] })
  expect((await app.repo.getSurvey('s1'))!.capture!.limitations).toEqual(['during flight'])
  expect(await app.outbox()).toHaveLength(0)
})

test('401 pauses and keeps the queue; signing in again drains it', async () => {
  const app = await readyApp()
  await app.repo.saveCapture('s1', comment('kept'))
  app.server.rejectAccess = true
  await app.sync.run()
  expect(app.session.state().status).toBe('expired')
  expect(await app.outbox()).toHaveLength(1)

  app.server.rejectAccess = false
  expect(await app.signIn()).toEqual({ ok: true })
  await app.sync.run()
  expect(app.server.applied).toBe(1)
  expect(await app.outbox()).toHaveLength(0)
})

test('a blocked survey does not stop another, and a later edit unblocks it', async () => {
  const app = await readyApp(['s1', 's2'])
  await app.repo.saveCapture('s1', comment('bad'))
  await app.repo.saveCapture('s2', comment('good'))
  app.server.failPut.s1 = 403
  await app.sync.run()
  expect(app.server.surveys.get('s2')!.capture.comments).toBe('good')
  expect((await app.repo.syncCounts()).blocked).toEqual([{ surveyId: 's1', reason: expect.any(String) }])

  delete app.server.failPut.s1
  await app.repo.saveCapture('s1', comment('fixed'))
  await app.sync.run()
  expect(app.server.surveys.get('s1')!.capture.comments).toBe('fixed')
  expect(await app.outbox()).toHaveLength(0)
})

test('a blocked survey is tried again only when the user asks', async () => {
  const app = await readyApp(['s1'])
  await app.repo.saveCapture('s1', comment('kept'))
  app.server.failPut.s1 = 403
  await app.sync.run()
  delete app.server.failPut.s1
  await app.sync.syncNow()
  expect(await app.outbox()).toHaveLength(1)
  await app.sync.syncNow({ retryBlocked: true })
  expect(await app.outbox()).toHaveLength(0)
  expect(app.server.surveys.get('s1')!.capture.comments).toBe('kept')
})

test('pull downloads today and tomorrow, and drops only clean surveys that left the list', async () => {
  const app = await startApp()
  app.server.add('today', '2026-12-29')
  app.server.add('tomorrow', '2026-12-30')
  app.server.add('later', '2027-01-05')
  await app.signIn()
  await app.sync.run()
  const downloaded = async () => (await app.repo.getJobs()).map((j) => [j.id, j.downloaded])
  expect(await downloaded()).toEqual([['today', true], ['tomorrow', true], ['later', false]])

  app.server.offline = true
  await app.repo.saveCapture('today', comment('unsent'))
  app.server.offline = false
  app.server.failPut.today = 403
  app.server.surveys.delete('today')
  app.server.surveys.delete('tomorrow')
  await app.sync.run()
  expect((await app.repo.getJobs()).map((j) => j.id)).toEqual(['today', 'later'])
})

test('a download never overwrites an edit made while it was fetching', async () => {
  const app = await readyApp()
  app.server.edit('s1', (c) => void (c.comments = 'server'))
  app.server.hold = async () => {
    app.server.hold = null
    await app.repo.saveCapture('s1', comment('local'))
  }
  await app.sync.downloadSurvey('s1')
  expect((await app.repo.getSurvey('s1'))!.capture!.comments).toBe('local')
})
