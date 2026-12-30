import { randomUUID } from 'crypto'
import { createMedia } from '../../lib/media'
import { createRepo } from '../../lib/repo'
import { createSession } from '../../lib/session'
import { createSync } from '../../lib/sync'
import { createTalk } from '../../lib/talk-service'
import type { FetchLike, SecureStore } from '../../lib/types'
import { createVoice } from '../../lib/voice'
import { fakeDevice, tempDir } from './media'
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
  root = tempDir(),
} = {}) {
  const db = await openNodeDb(file)
  const now = () => clock.now
  const device = fakeDevice(root)
  const { files } = device
  const repo = createRepo({ db, now, uuid: randomUUID, mediaUri: files.uri, supabaseUrl: config.supabaseUrl })
  const session = createSession({ db, store, files, fetch, now, config })
  const sync = createSync({ db, repo, session, fetch, now, random: () => 0.5, uuid: randomUUID, config, files })
  const local = { db, files, now, uuid: randomUUID, epoch: session.epoch, changed: repo.changed }
  const media = createMedia({ ...local, ...device, files, supabaseUrl: config.supabaseUrl })
  const voice = createVoice({ ...local, recorder: device.recorder, queued: () => {} })
  /** Whether the phone knows it has no signal. */
  const signal = { offline: false }
  const talk = createTalk({
    ...local,
    imaging: device.imaging,
    voice,
    request: sync.request,
    expire: sync.expire,
    offline: () => signal.offline,
    signedIn: () => session.state().status === 'signed_in',
    queued: () => {},
  })
  await media.startup()
  await session.load()
  const signIn = (options?: { discardOther?: boolean }) => session.signIn('a@example.test', 'right', options)
  const outbox = () => db.all<any>('SELECT * FROM outbox ORDER BY seq')
  const photos = async (id = 's1') => (await repo.getSurvey(id))!.photos
  return { server, file, store, clock, db, repo, session, sync, signIn, outbox, root, device, media, voice, talk, signal, photos }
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
