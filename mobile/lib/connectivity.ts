import type { FetchLike } from './types'
import { createEmitter } from './util'

export interface NetworkInfo {
  isConnected?: boolean | null
  isInternetReachable?: boolean | null
}

export interface NetworkSource {
  getNetworkStateAsync(): Promise<NetworkInfo>
  addNetworkStateListener(listener: (state: NetworkInfo) => void): { remove(): void }
}

const TIMEOUT_MS = 45_000

export function createConnectivity() {
  const emitter = createEmitter()
  const regained = createEmitter()
  let online: boolean | null = null // null = unknown

  const set = (next: boolean | null) => {
    if (next === online) return
    online = next
    emitter.emit()
  }

  // Only the OS announces "regained": letting a succeeding request do it would
  // spin the sync whenever one request keeps failing among others that work.
  const fromNetwork = (s: NetworkInfo) => {
    const wasOffline = online === false
    if (s.isConnected === false || s.isInternetReachable === false) set(false)
    else set(s.isInternetReachable === true ? true : null)
    if (wasOffline && online !== false) regained.emit()
  }

  return {
    subscribe: emitter.subscribe,
    onRegained: regained.subscribe,
    online: () => online,

    watch(source: NetworkSource) {
      source.getNetworkStateAsync().then(fromNetwork, () => {})
      const subscription = source.addNetworkStateListener(fromNetwork)
      return () => subscription.remove()
    },

    /** Adds a timeout and learns from how requests turn out. */
    wrap(fetch: FetchLike): FetchLike {
      return async (url, init) => {
        const controller = new AbortController()
        const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)
        try {
          const res = await fetch(url, { ...init, signal: controller.signal })
          set(true)
          return res
        } catch (err) {
          set(false)
          throw err
        } finally {
          clearTimeout(timer)
        }
      }
    },
  }
}

export type Connectivity = ReturnType<typeof createConnectivity>

/**
 * One send after a burst of changes. Whether there is signal is judged when the delay ends:
 * coming back from the camera the phone still reads as offline, and a sync already running
 * marks it online without any "regained", so skipping early would leave the photo behind.
 */
export function createSyncSoon(delayMs: number) {
  let timer: ReturnType<typeof setTimeout> | undefined
  return (sync: { run(): Promise<void>; isRunning(): boolean }, connectivity: Pick<Connectivity, 'online'>) => {
    clearTimeout(timer)
    timer = setTimeout(() => {
      // Offline, the reconnect trigger does it instead.
      if (sync.isRunning() || connectivity.online() !== false) void sync.run()
    }, delayMs)
  }
}
