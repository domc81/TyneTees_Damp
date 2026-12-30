import { createLock, LOCK_AFTER_MS } from '../lib/lock'
import { readyApp, startApp } from './helpers/app'
import { profile } from './helpers/server'

test('sign-in errors are typed and commit nothing', async () => {
  const app = await startApp()
  expect(await app.session.signIn('a@example.test', 'wrong')).toEqual({ ok: false, error: 'invalid_credentials' })
  app.server.offline = true
  expect(await app.signIn()).toEqual({ ok: false, error: 'offline' })
  app.server.offline = false
  app.server.user = { ...profile(), must_change_password: true }
  expect(await app.signIn()).toEqual({ ok: false, error: 'password_change_required' })
  expect(app.store.values.size).toBe(0)
  expect(await app.db.all('SELECT * FROM kv')).toHaveLength(0)
  expect(app.session.state().status).toBe('signed_out')
})

test('parallel callers share one refresh', async () => {
  const app = await readyApp()
  app.clock.now += 3_600_000
  const tokens = await Promise.all([1, 2, 3, 4].map(() => app.session.getAccessToken()))
  expect(app.server.refreshes).toBe(1)
  expect(new Set(tokens).size).toBe(1)
})

test('a network failure on refresh leaves the user signed in; a refusal expires the session', async () => {
  const app = await readyApp()
  await app.repo.saveCapture('s1', (c) => ({ ...c, comments: 'x' }))
  app.server.expireAccess()
  app.server.refreshMode = 'network'
  await app.sync.run()
  expect(app.session.state().status).toBe('signed_in')
  expect(await app.outbox()).toHaveLength(1)

  app.server.refreshMode = 'revoked'
  await app.sync.syncNow()
  expect(app.session.state().status).toBe('expired')
  expect(await app.outbox()).toHaveLength(1)
})

test("another user is warned about unsent work before it is discarded", async () => {
  const app = await readyApp()
  await app.repo.saveCapture('s1', (c) => ({ ...c, comments: 'x' }))
  app.server.user = profile('user-2')
  expect(await app.signIn()).toEqual({ ok: false, error: 'other_user_has_unsent', count: 1 })
  expect(await app.outbox()).toHaveLength(1)
  expect(await app.signIn({ discardOther: true })).toEqual({ ok: true })
  expect(await app.outbox()).toHaveLength(0)
  expect(await app.repo.getJobs()).toHaveLength(0)
})

const rowCounts = async (app: Awaited<ReturnType<typeof readyApp>>) => {
  const tables = await app.db.all<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table'")
  const counts: Record<string, number> = {}
  for (const { name } of tables) {
    counts[name] = (await app.db.first<{ n: number }>(`SELECT COUNT(*) AS n FROM "${name}"`))!.n
  }
  return counts
}

test('sign-out leaves zero rows in every table, and no tokens or photo files', async () => {
  const app = await readyApp()
  await app.repo.saveCapture('s1', (c) => ({ ...c, comments: 'x' }))
  await app.media.add('s1', { step: 'site_details', category: 'property_front' }, 'camera')
  await app.voice.start('s1', { kind: 'external' })
  await app.voice.stop()
  app.device.temp('left behind')
  await app.db.run("INSERT INTO proposals VALUES ('p', 's1', NULL, 0, '{}', 0)")
  const before = await rowCounts(app)
  expect(Object.keys(before).sort()).toEqual(
    ['kv', 'outbox', 'photos', 'proposals', 'sqlite_sequence', 'surveys', 'voice']
  )
  for (const n of Object.values(before)) expect(n).toBeGreaterThan(0)

  await app.session.signOut()
  for (const n of Object.values(await rowCounts(app))) expect(n).toBe(0)
  expect(app.store.values.size).toBe(0)
  expect(app.device.all()).toEqual([])
})

test.each(['jobs', 'surveys/s1', 'grant_type=refresh_token'])(
  'a %s response arriving after sign-out writes nothing',
  async (slow) => {
    const app = await readyApp()
    if (slow.startsWith('grant')) app.clock.now += 3_600_000
    let release!: () => void
    let reached!: () => void
    const waiting = new Promise<void>((r) => (reached = r))
    app.server.hold = (url) => {
      if (!url.includes(slow)) return
      app.server.hold = null
      reached()
      return new Promise<void>((r) => (release = r))
    }
    const work = slow === 'surveys/s1' ? app.sync.downloadSurvey('s1').catch(() => {}) : app.sync.run()
    await waiting
    await app.session.signOut()
    release()
    await work
    for (const n of Object.values(await rowCounts(app))) expect(n).toBe(0)
    expect(app.store.values.size).toBe(0)
    expect(app.session.state().status).toBe('signed_out')
  }
)

test('the lock applies on cold start and after 15 minutes away, never without enrolment', async () => {
  const app = await readyApp()
  let level = 2
  const clock = { now: 0 }
  const auth = { getEnrolledLevelAsync: async () => level, authenticateAsync: async () => ({ success: true }) }
  const lock = createLock({ db: app.db, auth, now: () => clock.now })
  await lock.load(true)
  expect(lock.state().locked).toBe(true)
  await lock.unlock()

  const away = async (ms: number) => {
    await lock.appStateChanged('background', true)
    clock.now += ms
    await lock.appStateChanged('active', true)
    return lock.state().locked
  }
  expect(await away(LOCK_AFTER_MS - 1)).toBe(false)
  expect(await away(LOCK_AFTER_MS)).toBe(true)
  level = 0
  await lock.load(true)
  expect(lock.state()).toMatchObject({ locked: false, available: false })
})
