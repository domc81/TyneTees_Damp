import { kvGet, kvSet, type Db } from './db'
import { createEmitter } from './util'

export const LOCK_AFTER_MS = 15 * 60_000

export interface DeviceAuth {
  /** 0 = the device has no passcode or biometric enrolled. */
  getEnrolledLevelAsync(): Promise<number>
  authenticateAsync(options: {
    promptMessage: string
    disableDeviceFallback: boolean
  }): Promise<{ success: boolean; error?: string }>
}

export function createLock({ db, auth, now }: { db: Db; auth: DeviceAuth; now: () => number }) {
  const emitter = createEmitter()
  let state = { locked: false, enabled: true, available: false }
  let backgroundedAt: number | null = null

  const set = (patch: Partial<typeof state>) => {
    state = { ...state, ...patch }
    emitter.emit()
  }
  // No enrolment: never lock, so nobody can be shut out.
  const isAvailable = () => auth.getEnrolledLevelAsync().then((level) => level > 0, () => false)

  async function lockIfWanted() {
    const available = await isAvailable()
    set({ available, locked: state.enabled && available })
  }

  return {
    subscribe: emitter.subscribe,
    state: () => state,

    /** Cold start. `hasData` is false when signed out. */
    async load(hasData: boolean) {
      state.enabled = (await kvGet(db, 'lock_enabled')) !== '0'
      if (hasData) await lockIfWanted()
      else set({ available: await isAvailable(), locked: false })
    },

    async appStateChanged(next: string, hasData: boolean) {
      if (next === 'background') backgroundedAt ??= now()
      if (next !== 'active' || backgroundedAt === null) return
      const away = now() - backgroundedAt
      backgroundedAt = null
      // A negative gap means the clock was changed: lock.
      if (!hasData || (away >= 0 && away < LOCK_AFTER_MS)) return
      // At once, so nothing private shows while the device is asked.
      set({ locked: state.enabled && state.available })
      await lockIfWanted()
    },

    async unlock(): Promise<boolean> {
      if (!(await isAvailable())) {
        set({ locked: false, available: false })
        return true
      }
      const result = await auth
        .authenticateAsync({ promptMessage: 'Unlock Tyne Tees Surveys', disableDeviceFallback: false })
        .catch(() => ({ success: false }))
      if (result.success) set({ locked: false })
      return result.success
    },

    async setEnabled(enabled: boolean) {
      await db.transaction((tx) => kvSet(tx, 'lock_enabled', enabled ? '1' : '0'))
      set({ enabled, locked: enabled && state.locked })
    },

    reset: () => set({ locked: false, enabled: true }),
  }
}

export type Lock = ReturnType<typeof createLock>
