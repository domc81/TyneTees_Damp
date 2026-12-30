import type { CaptureV2 } from '@core'
import { randomUUID } from 'expo-crypto'
import * as LocalAuthentication from 'expo-local-authentication'
import * as Network from 'expo-network'
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { AppState, Pressable, Text, View } from 'react-native'
import { readConfig } from './config'
import { createConnectivity, createSyncSoon, type Connectivity } from './connectivity'
import { NewerDatabaseError, openExpoDb, type Db } from './db'
import { createLock, type Lock } from './lock'
import { createMedia, UNDO_MS, type Media } from './media'
import { imaging, mediaFiles, picker, recorder, secureStore } from './platform'
import { createRepo, type Blocked, type JobEntry, type Repo, type SurveyRecord } from './repo'
import { createSession, type Session, type SessionState, type SignInResult } from './session'
import { surveyStages, type Stage } from './stages'
import { createSync, errorMessage, type Sync } from './sync'
import { createTalk, type Talk } from './talk-service'
import type {
  AddResult,
  FetchLike,
  Job,
  PhotoTarget,
  PhotoView,
  Profile,
  Stroke,
  Submission,
  Visibility,
  VoiceNote,
  VoiceTarget,
} from './types'
import { stable } from './util'
import { createVoice, type Voice } from './voice'

export interface Services {
  db: Db
  repo: Repo
  session: Session
  sync: Sync
  lock: Lock
  connectivity: Connectivity
  media: Media
  voice: Voice
  talk: Talk
}

const REQUEST_TIMEOUT_MS = 45_000
const UPLOAD_TIMEOUT_MS = 180_000
const SAVE_SYNC_DELAY_MS = 1_500

async function createServices(): Promise<Services> {
  const config = readConfig()
  const db = await openExpoDb()
  const connectivity = createConnectivity()
  const fetchImpl = connectivity.wrap((url, init) => {
    // Android has no default timeout, so one dead request would stall sync for good.
    // The timer is left running to cover reading the body as well.
    const abort = new AbortController()
    const upload = typeof init?.body === 'object'
    setTimeout(() => abort.abort(), upload ? UPLOAD_TIMEOUT_MS : REQUEST_TIMEOUT_MS)
    return fetch(url, { ...init, signal: abort.signal }) as ReturnType<FetchLike>
  })
  const now = () => Date.now()
  const uuid = () => randomUUID().toLowerCase()
  const repo = createRepo({ db, now, uuid, mediaUri: mediaFiles.uri, supabaseUrl: config.supabaseUrl })
  const session = createSession({ db, store: secureStore, files: mediaFiles, fetch: fetchImpl, now, config })
  const sync = createSync({ db, repo, session, fetch: fetchImpl, now, random: Math.random, uuid, config, files: mediaFiles })
  const local = { db, files: mediaFiles, now, uuid, epoch: session.epoch, changed: repo.changed }
  const media = createMedia({ ...local, picker, imaging, supabaseUrl: config.supabaseUrl })
  const voice = createVoice({ ...local, recorder, queued: () => syncSoon({ sync, connectivity }) })
  const talk = createTalk({
    ...local,
    imaging,
    voice,
    request: sync.request,
    expire: sync.expire,
    offline: () => connectivity.online() === false,
    signedIn: () => session.state().status === 'signed_in',
    queued: () => syncSoon({ sync, connectivity }),
  })
  const lock = createLock({ db, auth: LocalAuthentication, now })
  await session.load()
  await lock.load(session.state().status !== 'signed_out')
  // Tidying must never stop the app opening.
  await media.startup().catch(() => {})
  if (session.state().status !== 'signed_out') void media.recoverCamera().catch(() => {})
  return { db, repo, session, sync, lock, connectivity, media, voice, talk }
}

// One database connection per process, however often the provider mounts.
let services: Promise<Services> | null = null
const boot = () =>
  (services ??= createServices().catch((err) => {
    services = null
    throw err
  }))

const NOT_SUBMITTED: Submission = { state: 'none', waitingFor: { answers: 0, photos: 0, voice: 0 }, checks: [] }

const soon = createSyncSoon(SAVE_SYNC_DELAY_MS)
const syncSoon = ({ sync, connectivity }: Pick<Services, 'sync' | 'connectivity'>) => soon(sync, connectivity)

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
    const { session, sync, lock, connectivity, repo, voice } = app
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
      // Never leave the microphone on behind the user's back.
      if (next === 'background') void voice.stop().catch(() => {})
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
export function useLive<T>(load: (() => Promise<T>) | null, sources: Subscribe[]) {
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
      await app?.voice.cancel().catch(() => {})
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
  photos: PhotoView[]
  stages: Stage[]
  downloaded: boolean
  loading: boolean
  error: string | null
  retry(): Promise<void>
  save(next: CaptureV2 | ((current: CaptureV2) => CaptureV2)): Promise<CaptureV2>
  submission: Submission
  readOnly: boolean
  submit(): Promise<void>
  /** "Keep editing": false if the submit has already gone or is going now. */
  withdraw(): Promise<boolean>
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
  const submission = data?.submission ?? NOT_SUBMITTED
  return {
    submission,
    readOnly: ['waiting', 'sending', 'stuck', 'sent'].includes(submission.state),
    submit: useCallback(async () => {
      if (!app) throw new Error('The app is still starting')
      // A note still recording belongs to what is being submitted.
      await app.voice.stop().catch(() => {})
      await app.repo.submit(id)
      void app.sync.syncNow()
    }, [app, id]),
    withdraw: useCallback(async () => (await app?.repo.withdraw(id)) ?? false, [app, id]),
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

type PhotoPatch = { description?: string; visibility?: Visibility; category?: string }

export function usePhotos(surveyId: string): {
  photos: PhotoView[]
  addFromCamera(t: PhotoTarget): Promise<AddResult>
  addFromLibrary(t: PhotoTarget): Promise<AddResult>
  update(id: string, patch: PhotoPatch): Promise<void>
  annotate(id: string, strokes: Stroke[]): Promise<{ ok: true } | { ok: false; message: string }>
  remove(id: string): Promise<void>
  restore(id: string): Promise<void>
  retry(id: string): Promise<void>
} {
  const app = useServices()
  const load = useMemo(() => app && (() => app.repo.getSurvey(surveyId)), [app, surveyId])
  const { data } = useLive<SurveyRecord | null>(load, app ? [app.repo.subscribe] : [])
  const actions = useMemo(() => {
    const ready = () => {
      if (!app) throw new Error('The app is still starting')
      return app
    }
    async function then<T>(work: (a: Services) => Promise<T>) {
      const a = ready()
      const result = await work(a)
      syncSoon(a)
      return result
    }
    return {
      addFromCamera: (t: PhotoTarget) => then((a) => a.media.add(surveyId, t, 'camera')),
      addFromLibrary: (t: PhotoTarget) => then((a) => a.media.add(surveyId, t, 'library')),
      update: (id: string, patch: PhotoPatch) => then((a) => a.media.update(surveyId, id, patch)),
      annotate: (id: string, strokes: Stroke[]) => then((a) => a.media.annotate(surveyId, id, strokes)),
      async remove(id: string) {
        const { media, sync } = ready()
        await media.remove(surveyId, id)
        // Outlives the screen, so the removal is sent once undo has passed.
        setTimeout(
          () =>
            void media
              .purge()
              .then(() => sync.run())
              .catch(() => {}),
          UNDO_MS + 200
        )
      },
      restore: (id: string) => ready().media.restore(id),
      retry: (id: string) => then((a) => a.media.retry(id)),
    }
  }, [app, surveyId])
  return { photos: data?.photos ?? [], ...actions }
}

export function useVoice(
  surveyId: string,
  target: VoiceTarget
): {
  recording: boolean
  seconds: number
  level: number
  start(): Promise<'ok' | 'denied' | 'blocked' | 'failed'>
  stop(): Promise<void>
  cancel(): Promise<void>
  notes: VoiceNote[]
  retry(id: string): Promise<void>
  discard(id: string): Promise<void>
} {
  const app = useServices()
  // Callers may pass a new object each render.
  const key = stable(target)
  const load = useMemo(
    () =>
      app &&
      (async () => ({
        notes: await app.voice.notes(surveyId, JSON.parse(key) as VoiceTarget),
        active: app.voice.active(),
      })),
    [app, surveyId, key]
  )
  const { data } = useLive(load, app ? [app.repo.subscribe, app.voice.subscribe] : [])
  const active = data?.active
  const mine = !!active && active.surveyId === surveyId && stable(active.target) === key

  // Leaving the screen saves what was said.
  useEffect(
    () => () => {
      const now = app?.voice.active()
      if (app && now && now.surveyId === surveyId && stable(now.target) === key) void app.voice.stop().catch(() => {})
    },
    [app, surveyId, key]
  )

  return {
    recording: mine,
    seconds: mine ? active.seconds : 0,
    level: mine ? active.level : 0,
    notes: data?.notes ?? [],
    start: useCallback(
      async () => (app ? app.voice.start(surveyId, JSON.parse(key) as VoiceTarget) : 'failed'),
      [app, surveyId, key]
    ),
    stop: useCallback(async () => app?.voice.stop(), [app]),
    cancel: useCallback(async () => app?.voice.cancel(), [app]),
    retry: useCallback(async (id: string) => app?.voice.retry(id), [app]),
    discard: useCallback(
      async (id: string) => {
        await app?.voice.discard(id)
        // A submit may have been waiting for this note.
        if (app) syncSoon(app)
      },
      [app]
    ),
  }
}
