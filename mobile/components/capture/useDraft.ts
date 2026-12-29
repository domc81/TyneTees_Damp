import { useEffect, useState, useSyncExternalStore } from 'react'
import { AppState } from 'react-native'

export const DRAFT_DELAY_MS = 600

/** Holds what is being typed, without losing it to (or losing) a change made underneath. */
export function createDraft(initial: string) {
  let text = initial
  let base = initial // last value known to be stored
  let sent: string[] = [] // saved by us, not yet seen coming back
  let timer: ReturnType<typeof setTimeout> | undefined
  let commit: (value: string) => void = () => {}
  const listeners = new Set<() => void>()
  const latest = () => sent[sent.length - 1] ?? base

  function set(next: string) {
    text = next
    listeners.forEach((l) => l())
  }
  function flush() {
    clearTimeout(timer)
    if (text === latest()) return
    sent.push(text)
    commit(text)
  }
  function schedule() {
    clearTimeout(timer)
    timer = setTimeout(flush, DRAFT_DELAY_MS)
  }

  return {
    get: () => text,
    subscribe: (listener: () => void) => {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
    bind: (fn: (value: string) => void) => void (commit = fn),
    flush,
    set(next: string) {
      set(next)
      schedule()
    },
    /** The stored value changed. */
    receive(value: string) {
      const echo = sent.lastIndexOf(value)
      if (echo >= 0) {
        base = value
        sent.splice(0, echo + 1)
        return
      }
      if (value === base) return
      if (text === latest() && !sent.length) {
        base = value
        set(value)
        return
      }
      // Someone appended (a typed-up voice note): add their part to ours.
      const from = [...sent].reverse().concat(base).find((s) => value.startsWith(s))
      const added = from === undefined ? value : value.slice(from.length).replace(/^\s+/, '')
      base = value
      sent = []
      if (added && !text.includes(added)) set(text ? `${text}\n${added}` : added)
      if (text !== value) schedule()
    },
  }
}

/** Text state that saves shortly after typing stops, on blur (call flush), on leave and in the background. */
export function useDraft(value: string, commit: (v: string) => void) {
  const [draft] = useState(() => createDraft(value))
  const text = useSyncExternalStore(draft.subscribe, draft.get)
  // Declared first, so a flush below always has the current callback.
  useEffect(() => draft.bind(commit))
  useEffect(() => draft.receive(value), [draft, value])
  useEffect(() => {
    const sub = AppState.addEventListener('change', (next) => {
      if (next !== 'active') draft.flush()
    })
    return () => {
      sub?.remove()
      draft.flush()
    }
  }, [draft])
  return { text, setText: draft.set, flush: draft.flush }
}
