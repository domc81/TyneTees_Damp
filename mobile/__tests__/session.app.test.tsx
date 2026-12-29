import { act, render, renderHook, screen, waitFor } from '@testing-library/react-native'
import { Text } from 'react-native'
import { AppProvider, useJobs, useLock, useSession, useSurvey, useSyncStatus } from '../lib/app'
import * as database from '../lib/db'
import { readyApp } from './helpers/app'
import { openNodeDb } from './helpers/sqlite'

const mockStore = new Map<string, string>()

jest.mock('expo-crypto', () => ({ randomUUID: () => jest.requireActual('crypto').randomUUID() }))
jest.mock('expo-local-authentication', () => ({
  getEnrolledLevelAsync: async () => 0,
  authenticateAsync: async () => ({ success: true }),
}))
jest.mock('expo-network', () => ({
  getNetworkStateAsync: async () => ({ isConnected: false }),
  addNetworkStateListener: () => ({ remove() {} }),
}))
jest.mock('../lib/config', () => ({ readConfig: () => jest.requireActual('./helpers/server').config }))
jest.mock('../lib/platform', () => ({
  secureStore: {
    get: async (k: string) => mockStore.get(k) ?? null,
    set: async (k: string, v: string) => void mockStore.set(k, v),
    remove: async (k: string) => void mockStore.delete(k),
  },
  mediaFiles: { uri: (_k: string, n: string) => n, list: async () => [], wipeAll: async () => {} },
  picker: { pending: async () => [] },
  imaging: {},
  recorder: {},
}))

test('a database that will not open shows an error, not a blank screen', async () => {
  jest.spyOn(database, 'openExpoDb').mockRejectedValueOnce(new Error('corrupt'))
  render(
    <AppProvider>
      <Text>content</Text>
    </AppProvider>
  )
  expect(await screen.findByText(/could not open its saved data/)).toBeTruthy()
})

test('a cold offline start shows the cached jobs and survey', async () => {
  const first = await readyApp()
  for (const [k, v] of first.store.values) mockStore.set(k, v)
  await first.db.close()
  jest.spyOn(database, 'openExpoDb').mockImplementation(() => openNodeDb(first.file))
  global.fetch = jest.fn().mockRejectedValue(new TypeError('Network request failed'))

  const { result, unmount } = renderHook(
    () => ({
      session: useSession(),
      jobs: useJobs(),
      survey: useSurvey('s1'),
      sync: useSyncStatus(),
      lock: useLock(),
    }),
    { wrapper: AppProvider }
  )
  expect(result.current.session.status).toBe('loading')
  expect(result.current.jobs.loading).toBe(true)
  await waitFor(() => expect(result.current.survey.downloaded).toBe(true))
  await waitFor(() => expect(result.current.sync.state).toBe('offline'))
  expect(result.current.session.status).toBe('signed_in')
  expect(result.current.jobs.jobs.map((j) => j.id)).toEqual(['s1'])
  expect(result.current.survey.stages).toHaveLength(5)
  expect(result.current.lock.locked).toBe(false)

  await act(async () => {
    await result.current.survey.save((c) => ({ ...c, comments: 'offline edit' }))
  })
  await waitFor(() => expect(result.current.sync.waiting).toBe(1))
  expect(result.current.session.pendingCount).toBe(1)
  unmount()
})
