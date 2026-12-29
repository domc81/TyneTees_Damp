// A stateful stand-in for lib/app, so screen tests can read what was saved.
import { fromLegacy, type CaptureV2 } from '@core'
import type { PhotoView } from '../../lib/types'

export const store = {
  capture: fromLegacy({}, []) as CaptureV2,
  photos: [] as PhotoView[],
  listeners: new Set<() => void>(),
  version: 0,
}

export const emit = () => {
  store.version++
  store.listeners.forEach((l) => l())
}

export const photoActions = {
  addFromCamera: jest.fn(),
  addFromLibrary: jest.fn(),
  update: jest.fn(async () => {}),
  annotate: jest.fn(async () => ({ ok: true as const })),
  remove: jest.fn(async (_id: string) => {}),
  restore: jest.fn(async (_id: string) => {}),
  retry: jest.fn(async () => {}),
}

export const photo = (patch: Partial<PhotoView> & { id: string }): PhotoView => ({
  step: 'external_inspection',
  category: 'general',
  description: '',
  visibility: 'customer',
  uri: 'file:///a.jpg',
  originalUri: 'file:///a.jpg',
  width: 1920,
  height: 1440,
  strokes: [],
  status: 'uploaded',
  ...patch,
})

export function resetStore() {
  store.capture = fromLegacy({}, [])
  store.photos = []
  store.listeners.clear()
}

export function appMock() {
  const { useSyncExternalStore } = jest.requireActual('react')
  const useStore = () =>
    useSyncExternalStore(
      (l: () => void) => {
        store.listeners.add(l)
        return () => store.listeners.delete(l)
      },
      () => store.version
    )
  const save = async (next: CaptureV2 | ((c: CaptureV2) => CaptureV2)) => {
    store.capture = typeof next === 'function' ? next(store.capture) : next
    emit()
    return store.capture
  }
  return {
    useSurvey: () => {
      useStore()
      return { job: null, capture: store.capture, photos: store.photos, stages: [], loading: false, save }
    },
    usePhotos: () => {
      useStore()
      return { photos: store.photos, ...photoActions }
    },
    useVoice: () => ({
      recording: false,
      seconds: 0,
      level: 0,
      notes: [],
      start: async () => 'ok',
      stop: async () => {},
      cancel: async () => {},
      retry: async () => {},
      discard: async () => {},
    }),
    useJobs: () => ({ jobs: [], loading: false, refreshing: false, lastSyncedAt: null, error: null, refresh: jest.fn() }),
    useSyncStatus: () => ({ state: 'synced', waiting: 0, blocked: [], syncNow: jest.fn() }),
  }
}
