import { createSyncSoon } from '@/lib/connectivity'

beforeEach(() => jest.useFakeTimers())
afterEach(() => jest.useRealTimers())

function setup(online: boolean | null) {
  const state = { online, running: false }
  const sync = { run: jest.fn(async () => {}), isRunning: () => state.running }
  const soon = createSyncSoon(1500)
  return { state, sync, save: () => soon(sync, { online: () => state.online }) }
}

test('a burst of changes sends once', () => {
  const { sync, save } = setup(true)
  save()
  jest.advanceTimersByTime(1000)
  save()
  jest.advanceTimersByTime(1499)
  expect(sync.run).not.toHaveBeenCalled()
  jest.advanceTimersByTime(1)
  expect(sync.run).toHaveBeenCalledTimes(1)
})

test('a photo saved while the phone still reads as offline is sent once it is back', () => {
  const { state, sync, save } = setup(false)
  save()
  state.online = true
  jest.advanceTimersByTime(1500)
  expect(sync.run).toHaveBeenCalledTimes(1)
})

test('a photo saved during a sync asks for another pass, whatever the signal says', () => {
  const { state, sync, save } = setup(false)
  save()
  state.running = true
  jest.advanceTimersByTime(1500)
  expect(sync.run).toHaveBeenCalledTimes(1)
})

test('offline, nothing is sent', () => {
  const { sync, save } = setup(false)
  save()
  jest.advanceTimersByTime(60_000)
  expect(sync.run).not.toHaveBeenCalled()
})
