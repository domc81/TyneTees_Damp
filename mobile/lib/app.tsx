import type { CaptureV2 } from '@core'
import { randomUUID } from 'expo-crypto'
import * as LocalAuthentication from 'expo-local-authentication'
import * as Network from 'expo-network'
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { AppState, Pressable, Text, View } from 'react-native'
import { readConfig } from './config'
import { createConnectivity, type Connectivity } from './connectivity'
import { NewerDatabaseError, openExpoDb, type Db } from './db'
import { createLock, type Lock } from './lock'
import { photoFiles, secureStore } from './platform'
import { createRepo, type Blocked, type JobEntry, type Repo, type SurveyRecord } from './repo'
import { createSession, type Session, type SessionState, type SignInResult } from './session'
import { surveyStages, type Stage } from './stages'
import { createSync, errorMessage, type Sync } from './sync'
import type { FetchLike, Job, Photo, Profile } from './types'

export interface Services {
  db: Db
  repo: Repo
  session: Session
  sync: Sync
  lock: Lock
  connectivity: Connectivity
}

const REQUEST_TIMEOUT_MS = 45_000
const SAVE_SYNC_DELAY_MS = 1_500

async function createServices(): Promise<Services> {
  const config = readConfig()
  const db = await openExpoDb()
  const connectivity = createConnectivity()
  const fetchImpl = connectivity.wrap((url, init) => {
    // Android has no default timeout, so one dead request would stall sync for good.
    // The timer is left running to cover reading the body as well.
    const abort = new AbortController()
    setTimeout(() => abort.abort(), REQUEST_TIMEOUT_MS)
    return fetch(url, { ...init, signal: abort.signal }) as ReturnType<FetchLike>
  })
  const now = () => Date.now()
  const uuid = () => randomUUID().toLowerCase()
  const repo = createRepo({ db, now, uuid })
  const session = createSession({ db, store: secureStore, files: photoFiles, fetch: fetchImpl, now, config })
  const sync = createSync({ db, repo, session, fetch: fetchImpl, now, random: Math.random, uuid, config })
  const lock = createLock({ db, auth: LocalAuthentication, now })
  await session.load()
  await lock.load(session.state().status !== 'signed_out')
  return { db, repo, session, sync, lock, connectivity }
}

// One database connection per process, however often the provider mounts.
let services: Promise<Services> | null = null
const boot = () =>
  (services ??= createServices().catch((err) => {
    services = null
    throw err
  }))

let soon: ReturnType<typeof setTimeout> | undefined
/** One send after a burst of edits. Offline, the reconnect trigger does it instead. */
function syncSoon({ sync, connectivity }: Services) {
  clearTimeout(soon)
  if (connectivity.online() !== false) soon = setTimeout(() => void sync.run(), SAVE_SYNC_DELAY_MS)
}

const Context = createContext<Services | null>(null)

export function AppProvider({
  children,
  renderError,
}: {
  children: ReactNode
  renderError?: (message: string, retry: () => void) => ReactNode
}) {
  const [app, setApp] = useState<Services | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let live = true
    boot().then(
      (s) => live && setApp(s),
      (err) =>
        live &&
        setError(
          err instanceof NewerDatabaseError
            ? err.message
            : 'The app could not open its saved data. Nothing has been deleted.'
        )
    )
    return () => {
      live = false
    }
  }, [attempt])

  useEffect(() => {
    if (!app) return
    const { session, sync, lock, connectivity, repo } = app
    const hasData = () => session.state().status !== 'signed_out'
    const stopWatching = connectivity.watch(Network)
    const stopRegained = connectivity.onRegained(() => void sync.syncNow())
    let status = session.state().status
    const stopSession = session.subscribe(() => {
      const next = session.state().status
      if (next === status) return
      status = next
      if (next === 'signed_out') lock.reset()
      if (next === 'signed_in') void sync.run()
      repo.changed()
    })
    const appState = AppState.addEventListener('change', (next) => {
      void lock.appStateChanged(next, hasData())
      if (next === 'active') void sync.syncNow()
    })
    const timer = setInterval(async () => {
      if (AppState.currentState === 'active' && (await repo.pendingCount()) > 0) void sync.run()
    }, 60_000)
    void sync.syncNow()
    return () => {
      stopWatching()
      stopRegained()
      stopSession()
      appState.remove()
      clearInterval(timer)
    }
  }, [app])

  const retry = () => {
    setError(null)
    setAttempt((n) => n + 1)
  }

  if (error) {
    if (renderError) return <>{renderError(error, retry)}</>
    return (
      <View style={{ flex: 1, justifyContent: 'center', padding: 32, backgroundColor: '#fff' }}>
        <Text style={{ fontSize: 18, color: '#111', marginBottom: 24 }}>{error}</Text>
        <Pressable accessibilityRole="button" onPress={retry}>
          <Text style={{ fontSize: 18, color: '#0c8ce9' }}>Try again</Text>
        </Pressable>
      </View>
    )
  }
  return <Context.Provider value={app}>{children}</Context.Provider>
}

/** Null until the local data is open. */
export const useServices = () => useContext(Context)

type Subscribe = (listener: () => void) => () => void

/** Re-reads whenever a source changes; `data` is undefined while loading. */
function useLive<T>(load: (() => Promise<T>) | null, sources: Subscribe[]) {
  const [result, setResult] = useState<{ load: unknown; data?: T; error: string | null }>({ load: null, error: null })
  useEffect(() => {
    if (!load) return
    let live = true
    let latest = 0
    const read = () => {
      const mine = ++latest
      load().then(
        (data) => live && mine === latest && setResult({ load, data, error: null }),
        () => live && mine === latest && setResult({ load, error: 'Saved data could not be read.' })
      )
    }
    read()
    const stops = sources.map((subscribe) => subscribe(read))
    return () => {
      live = false
      stops.forEach((stop) => stop())
    }
    // Sources belong to the same singletons as `load`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [load])
  // Never hand one survey's data to another's screen.
  return result.load === load ? result : { load, data: undefined, error: null }
}

export function useSession(): SessionState & {
  signIn(email: string, password: string, options?: { discardOther?: boolean }): Promise<SignInResult>
  signOut(): Promise<void>
  pendingCount: number
} {
  const app = useServices()
  const load = useMemo(
    () =>
      app &&
      (async () => ({ state: app.session.state(), pending: await app.repo.pendingCount() })),
    [app]
  )
  const { data } = useLive(load, app ? [app.session.subscribe, app.repo.subscribe] : [])
  const state: { status: SessionState['status']; profile: Profile | null } = data?.state ?? {
    status: 'loading',
    profile: null,
  }
  return {
    ...state,
    pendingCount: data?.pending ?? 0,
    signIn: useCallback(
      async (email, password, options) =>
        app ? app.session.signIn(email, password, options) : { ok: false, error: 'server' },
      [app]
    ),
    signOut: useCallback(async () => {
      await app?.session.signOut()
      app?.repo.changed()
    }, [app]),
  }
}

export function useJobs() {
  const app = useServices()
  const [refreshing, setRefreshing] = useState(false)
  const load = useMemo(
    () => app && (async () => ({ jobs: await app.repo.getJobs(), lastSyncedAt: await app.sync.lastSyncedAt() })),
    [app]
  )
  const { data, error } = useLive(load, app ? [app.repo.subscribe, app.sync.subscribe] : [])
  const jobs: JobEntry[] = data?.jobs ?? []
  const lastSyncedAt = data?.lastSyncedAt ?? null
  // Never synced and still fetching is loading, not "no jobs".
  const firstSync =
    app?.session.state().status === 'signed_in' && !jobs.length && lastSyncedAt === null && !app.sync.lastError()
  return {
    jobs,
    loading: (!data && !error) || firstSync,
    refreshing,
    lastSyncedAt,
    error: error ?? app?.sync.lastError() ?? null,
    refresh: useCallback(async () => {
      if (!app) return
      setRefreshing(true)
      try {
        await app.sync.syncNow()
      } finally {
        setRefreshing(false)
      }
    }, [app]),
  }
}

export function useSurvey(id: string): {
  job: Job | null
  capture: CaptureV2 | null
  photos: Photo[]
  stages: Stage[]
  downloaded: boolean
  loading: boolean
  error: string | null
  retry(): Promise<void>
  save(next: CaptureV2 | ((current: CaptureV2) => CaptureV2)): Promise<CaptureV2>
} {
  const app = useServices()
  const load = useMemo(() => app && (() => app.repo.getSurvey(id)), [app, id])
  const { data, error } = useLive<SurveyRecord | null>(load, app ? [app.repo.subscribe] : [])
  const [fetching, setFetching] = useState<{ id: string; busy: boolean; error: string | null } | null>(null)

  const download = useCallback(
    () =>
      app?.sync.downloadSurvey(id).then(
        () => setFetching({ id, busy: false, error: null }),
        (err) => setFetching({ id, busy: false, error: errorMessage(err) })
      ),
    [app, id]
  )
  const retry = useCallback(async () => {
    setFetching({ id, busy: true, error: null })
    await download()
  }, [download, id])

  // Until the first attempt reports, `fetching` is empty and reads as loading.
  const missing = data !== undefined && !data?.downloaded
  useEffect(() => {
    if (missing) void download()
  }, [missing, download])

  const capture = data?.capture ?? null
  const stages = useMemo(
    () => (capture ? surveyStages(capture, data?.photos ?? [], !!data?.job.survey_completed) : []),
    [capture, data]
  )
  const mine = fetching?.id === id ? fetching : null
  return {
    job: data?.job ?? null,
    capture,
    photos: data?.photos ?? [],
    stages,
    downloaded: !!data?.downloaded,
    loading: (data === undefined && !error) || (missing && (!mine || mine.busy)),
    error: error ?? (missing ? (mine?.error ?? null) : null),
    retry,
    save: useCallback(
      async (next) => {
        if (!app) throw new Error('The app is still starting')
        const saved = await app.repo.saveCapture(id, next)
        syncSoon(app)
        return saved
      },
      [app, id]
    ),
  }
}

export function useSyncStatus(): {
  state: 'synced' | 'syncing' | 'waiting' | 'offline' | 'attention' | 'signed_out'
  waiting: number
  blocked: Blocked[]
  syncNow(): Promise<void>
} {
  const app = useServices()
  const load = useMemo(() => app && (() => app.repo.syncCounts()), [app])
  const sources = app
    ? [app.repo.subscribe, app.sync.subscribe, app.session.subscribe, app.connectivity.subscribe]
    : []
  const { data } = useLive(load, sources)
  const waiting = data?.waiting ?? 0
  const blocked = data?.blocked ?? []
  const state =
    app?.session.state().status === 'expired'
      ? 'signed_out'
      : app?.sync.isRunning()
        ? 'syncing'
        : app?.connectivity.online() === false
          ? 'offline'
          : blocked.length
            ? 'attention'
            : waiting
              ? 'waiting'
              : 'synced'
  return { state, waiting, blocked, syncNow: useCallback(async () => app?.sync.syncNow({ retryBlocked: true }), [app]) }
}

export function useLock() {
  const app = useServices()
  const load = useMemo(() => app && (async () => app.lock.state()), [app])
  const { data } = useLive(load, app ? [app.lock.subscribe] : [])
  // Read directly on the first render so content never flashes before the lock.
  const state = data ?? app?.lock.state() ?? { locked: false, enabled: true, available: false }
  return {
    ...state,
    unlock: useCallback(async () => (await app?.lock.unlock()) ?? false, [app]),
    setEnabled: useCallback(async (enabled: boolean) => app?.lock.setEnabled(enabled), [app]),
  }
}
