import { randomUUID } from 'crypto'
import { createRepo } from '../../lib/repo'
import { createSession } from '../../lib/session'
import { createSync } from '../../lib/sync'
import type { FetchLike, SecureStore } from '../../lib/types'
import { config, fakeServer } from './server'
import { openNodeDb, tempDbPath } from './sqlite'

export function memoryStore(): SecureStore & { values: Map<string, string> } {
  const values = new Map<string, string>()
  return {
    values,
    get: async (k) => values.get(k) ?? null,
    set: async (k, v) => void values.set(k, v),
    remove: async (k) => void values.delete(k),
  }
}

/** One "app process": call again with the same file and store to simulate a relaunch. */
export async function startApp({
  server = fakeServer(),
  file = tempDbPath(),
  store = memoryStore(),
  clock = { now: new Date(2026, 11, 29, 8).getTime() },
  fetch = server.fetch as FetchLike,
} = {}) {
  const db = await openNodeDb(file)
  const now = () => clock.now
  const removed: string[] = []
  const files = { remove: async (uri: string) => void removed.push(uri), wipeAll: async () => {} }
  const repo = createRepo({ db, now, uuid: randomUUID })
  const session = createSession({ db, store, files, fetch, now, config })
  const sync = createSync({ db, repo, session, fetch, now, random: () => 0.5, uuid: randomUUID, config })
  await session.load()
  const signIn = (options?: { discardOther?: boolean }) => session.signIn('a@example.test', 'right', options)
  const outbox = () => db.all<any>('SELECT * FROM outbox ORDER BY seq')
  return { server, file, store, clock, db, repo, session, sync, signIn, outbox, removed }
}

export type TestApp = Awaited<ReturnType<typeof startApp>>

/** Signed in with the given surveys downloaded. */
export async function readyApp(ids = ['s1'], options: Parameters<typeof startApp>[0] = {}) {
  const app = await startApp(options)
  for (const id of ids) app.server.add(id)
  await app.signIn()
  await app.sync.run()
  for (const id of ids) await app.sync.downloadSurvey(id)
  return app
}
