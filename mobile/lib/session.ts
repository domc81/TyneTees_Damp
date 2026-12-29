import { kvGet, kvSet, type Db, type Tx } from './db'
import { countPending } from './repo'
import {
  AuthError,
  NetworkError,
  type Config,
  type FetchLike,
  type FetchResponse,
  type PhotoFiles,
  type Profile,
  type SecureStore,
} from './types'
import { createEmitter, createMutex } from './util'

export type SessionStatus = 'loading' | 'signed_out' | 'signed_in' | 'expired'

export type SignInError =
  | 'invalid_credentials'
  | 'offline'
  | 'password_change_required'
  | 'not_allowed'
  | 'server'

export type SignInResult =
  | { ok: true }
  | { ok: false; error: SignInError }
  | { ok: false; error: 'other_user_has_unsent'; count: number }

export interface SessionState {
  status: SessionStatus
  profile: Profile | null
}

export interface SessionDeps {
  db: Db
  store: SecureStore
  files: PhotoFiles
  fetch: FetchLike
  now: () => number
  config: Config
}

const ACCESS = 'ttdp.access_token'
const REFRESH = 'ttdp.refresh_token'
const EXPIRES = 'ttdp.expires_at'
const EARLY_MS = 60_000

interface Tokens {
  access_token: string
  refresh_token: string
  expires_in: number
}

/** Removes every local trace of the account's data. */
export async function wipeLocalData(db: Db, files: PhotoFiles) {
  const photos = await db.all<{ local_uri: string }>('SELECT local_uri FROM photos')
  // Files first: if this is interrupted, the rows that name them still exist.
  for (const p of photos) await files.remove(p.local_uri).catch(() => {})
  await files.wipeAll().catch(() => {})
  await db.transaction(async (tx) => {
    const tables = await tx.all<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table'")
    // sqlite_sequence last, after the deletes that could touch it.
    tables.sort((a, b) => Number(a.name === 'sqlite_sequence') - Number(b.name === 'sqlite_sequence'))
    for (const { name } of tables) await tx.exec(`DELETE FROM "${name}"`)
  })
  await db.exec('VACUUM')
  await db.exec('PRAGMA wal_checkpoint(TRUNCATE)')
}

export function createSession({ db, store, files, fetch, now, config }: SessionDeps) {
  const emitter = createEmitter()
  const tokenLock = createMutex()
  let state: SessionState = { status: 'loading', profile: null }
  // epoch: the local data set. generation: the token set. Work started under an
  // older value must not write anything.
  let epoch = 0
  let generation = 0
  let refreshing: { generation: number; promise: Promise<string> } | null = null

  const set = (next: SessionState) => {
    state = next
    emitter.emit()
  }

  const call = async (url: string, init: Parameters<FetchLike>[1], impl = fetch) => {
    try {
      return await impl(url, init)
    } catch {
      throw new NetworkError()
    }
  }

  const auth = (path: string, body: object | null, bearer?: string) =>
    call(`${config.supabaseUrl}/auth/v1/${path}`, {
      method: 'POST',
      headers: {
        apikey: config.supabaseAnonKey,
        'Content-Type': 'application/json',
        ...(bearer ? { Authorization: `Bearer ${bearer}` } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    })

  const logout = (accessToken: string) => {
    auth('logout?scope=local', null, accessToken).catch(() => {})
  }

  const writeTokens = async (t: Tokens) => {
    // The refresh token rotates, so it is saved first.
    await store.set(REFRESH, t.refresh_token)
    await store.set(ACCESS, t.access_token)
    await store.set(EXPIRES, String(now() + t.expires_in * 1000))
  }

  const clearTokens = () =>
    tokenLock(async () => {
      for (const key of [ACCESS, REFRESH, EXPIRES]) await store.remove(key)
    })

  async function readTokens(res: FetchResponse): Promise<Tokens | null> {
    try {
      const body = await res.json()
      return body?.access_token && body?.refresh_token && body?.expires_in ? (body as Tokens) : null
    } catch {
      return null
    }
  }

  async function markExpired(since = generation) {
    const wrote = await db.transaction(async (tx: Tx) => {
      if (since !== generation || state.status !== 'signed_in') return false
      await kvSet(tx, 'expired', '1')
      return true
    })
    if (wrote) set({ status: 'expired', profile: state.profile })
  }

  async function doRefresh(stale: string | null, since: number): Promise<string> {
    const current = await store.get(ACCESS)
    if (current && current !== stale) return current // someone else already rotated it
    const refreshToken = await store.get(REFRESH)
    if (since !== generation) throw new AuthError('signed_out')
    if (!refreshToken) {
      await markExpired(since)
      throw new AuthError('expired')
    }
    let res: FetchResponse
    try {
      res = await auth('token?grant_type=refresh_token', { refresh_token: refreshToken })
    } catch {
      throw new AuthError('offline')
    }
    if (res.status === 400 || res.status === 401) {
      await markExpired(since)
      throw new AuthError(since === generation ? 'expired' : 'signed_out')
    }
    const tokens = res.status === 200 ? await readTokens(res) : null
    if (!tokens) throw new AuthError('offline')
    await tokenLock(async () => {
      if (since !== generation) throw new AuthError('signed_out')
      await writeTokens(tokens)
    })
    return tokens.access_token
  }

  /** Single flight: refresh tokens rotate, so two refreshes would revoke each other. */
  function refresh(stale: string | null): Promise<string> {
    if (refreshing?.generation === generation) return refreshing.promise
    const entry = { generation, promise: doRefresh(stale, generation) }
    refreshing = entry
    const done = () => {
      if (refreshing === entry) refreshing = null
    }
    entry.promise.then(done, done)
    return entry.promise
  }

  async function getAccessToken(): Promise<string> {
    if (state.status === 'expired') throw new AuthError('expired')
    if (state.status !== 'signed_in') throw new AuthError('signed_out')
    const access = await store.get(ACCESS)
    const expires = Number(await store.get(EXPIRES))
    if (access && now() < expires - EARLY_MS) return access
    try {
      return await refresh(access)
    } catch (err) {
      // The device clock may be wrong: let the server judge the token we have.
      if (access && err instanceof AuthError && err.kind === 'offline') return access
      throw err
    }
  }

  async function finishSignOut() {
    await clearTokens()
    await wipeLocalData(db, files)
  }

  return {
    subscribe: emitter.subscribe,
    state: () => state,
    epoch: () => epoch,
    getAccessToken,
    markExpired: () => markExpired(),
    pendingCount: () => countPending(db),

    /** Bearer request; one refresh and retry on 401. */
    async authedFetch(url: string, init: NonNullable<Parameters<FetchLike>[1]> = {}, impl = fetch) {
      const since = epoch
      const send = (token: string) => {
        if (since !== epoch) throw new AuthError('signed_out')
        return call(url, { ...init, headers: { ...init.headers, Authorization: `Bearer ${token}` } }, impl)
      }
      const token = await getAccessToken()
      const res = await send(token)
      return res.status === 401 ? send(await refresh(token)) : res
    },

    async load() {
      if (await kvGet(db, 'signing_out')) await finishSignOut()
      const stored = await kvGet(db, 'profile')
      const expired = await kvGet(db, 'expired')
      if (!stored) {
        // iOS keeps the keychain across reinstalls.
        await clearTokens()
        set({ status: 'signed_out', profile: null })
        return
      }
      // An unreadable keystore means signing in again, not an app that cannot start.
      const hasToken = !!(await store.get(REFRESH).catch(() => null))
      set({ status: expired || !hasToken ? 'expired' : 'signed_in', profile: JSON.parse(stored) })
    },

    async signIn(email: string, password: string, options: { discardOther?: boolean } = {}): Promise<SignInResult> {
      const fail = (error: SignInError): SignInResult => ({ ok: false, error })
      const since = generation
      let tokens: Tokens
      let profile: Profile
      try {
        const res = await auth('token?grant_type=password', { email: email.trim(), password })
        if ([400, 401, 422].includes(res.status)) return fail('invalid_credentials')
        const read = res.status === 200 ? await readTokens(res) : null
        if (!read) return fail('server')
        tokens = read
        const me = await call(`${config.apiBaseUrl}/api/mobile/me`, {
          headers: { Authorization: `Bearer ${tokens.access_token}` },
        })
        if (me.status === 403) return fail('not_allowed')
        if (me.status !== 200) return fail('server')
        profile = (await me.json()).profile
        if (!profile?.id) return fail('server')
      } catch (err) {
        return fail(err instanceof NetworkError ? 'offline' : 'server')
      }
      if (since !== generation) return fail('server')
      if (profile.must_change_password) {
        logout(tokens.access_token)
        await clearTokens()
        return fail('password_change_required')
      }

      const stored = await kvGet(db, 'profile')
      const other = !!stored && (JSON.parse(stored) as Profile).id !== profile.id
      if (other) {
        const count = await countPending(db)
        if (count > 0 && !options.discardOther) {
          logout(tokens.access_token)
          return { ok: false, error: 'other_user_has_unsent', count }
        }
        epoch++
        await wipeLocalData(db, files)
      }
      generation++
      await tokenLock(() => writeTokens(tokens))
      await db.transaction(async (tx) => {
        await kvSet(tx, 'profile', JSON.stringify(profile))
        await kvSet(tx, 'expired', null)
        await tx.run('UPDATE outbox SET next_attempt_at = 0')
      })
      set({ status: 'signed_in', profile })
      return { ok: true }
    },

    async signOut() {
      epoch++
      generation++
      set({ status: 'signed_out', profile: null })
      // Survives a crash part-way, so the next launch finishes the wipe.
      await db.transaction((tx) => kvSet(tx, 'signing_out', '1'))
      const access = await store.get(ACCESS).catch(() => null)
      if (access) logout(access)
      await finishSignOut()
      emitter.emit()
    },
  }
}

export type Session = ReturnType<typeof createSession>
