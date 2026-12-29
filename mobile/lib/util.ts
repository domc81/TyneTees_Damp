export { stable } from '@core/util'

export function createEmitter() {
  const listeners = new Set<() => void>()
  return {
    emit: () => listeners.forEach((l) => l()),
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
  }
}

export type Emitter = ReturnType<typeof createEmitter>

/** Runs tasks one at a time, in call order. A failed task does not stall the queue. */
export function createMutex() {
  let tail: Promise<unknown> = Promise.resolve()
  return <T>(task: () => Promise<T>): Promise<T> => {
    const result = tail.then(task, task)
    tail = result.catch(() => {})
    return result
  }
}
