'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import type { TodayList, TodayTask } from '@/lib/today'
import type { SnoozeChoice } from '@/lib/today-rules'
import { dayMonth } from './format'

const REFRESH_MS = 60_000
export const COLLAPSE_MS = 200

export const BULK = 'mark-sent'

export const taskId = (task: TodayTask) => `${task.enquiry_id}:${task.key}`

export interface Hidden {
  /** Collapse has finished */
  gone: boolean
  /** Forget this entry once a list requested at or after this number arrives */
  clearFrom: number | null
}

async function post<T>(url: string, body?: unknown): Promise<T> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const data = await res.json().catch(() => null)
  if (!res.ok) throw new Error(data?.error || 'That did not work. Please try again.')
  return data as T
}

const message = (err: unknown) =>
  err instanceof Error && !(err instanceof TypeError) ? err.message : 'No connection. Please try again.'

const SNOOZED: Record<SnoozeChoice, string> = {
  tomorrow: 'Snoozed until tomorrow',
  three_days: 'Snoozed for 3 days',
  next_week: 'Snoozed until next week',
}

export function useToday() {
  const [list, setList] = useState<TodayList | null>(null)
  const [loadedAt, setLoadedAt] = useState<Date | null>(null)
  const [failed, setFailed] = useState(false)
  const [hidden, setHidden] = useState<Record<string, Hidden>>({})
  const [busy, setBusy] = useState<string | null>(null)
  const requested = useRef(0)
  const applied = useRef(0)
  const saves = useRef(new Map<string, Promise<unknown>>())

  const load = useCallback(async () => {
    const seq = ++requested.current
    try {
      const res = await fetch('/api/today', { cache: 'no-store' })
      if (!res.ok) throw new Error(String(res.status))
      const data = (await res.json()) as TodayList
      if (seq < applied.current) return
      applied.current = seq
      setList(data)
      setLoadedAt(new Date())
      setFailed(false)
      setHidden((all) =>
        Object.fromEntries(Object.entries(all).filter(([, h]) => h.clearFrom === null || h.clearFrom > seq))
      )
    } catch {
      if (seq >= applied.current) setFailed(true)
    }
  }, [])

  useEffect(() => {
    void load()
    const refresh = () => {
      if (document.visibilityState === 'visible') void load()
    }
    const timer = setInterval(refresh, REFRESH_MS)
    window.addEventListener('focus', refresh)
    return () => {
      clearInterval(timer)
      window.removeEventListener('focus', refresh)
    }
  }, [load])

  const hide = useCallback((id: string) => {
    setHidden((all) => ({ ...all, [id]: { gone: false, clearFrom: null } }))
    setTimeout(() => {
      setHidden((all) => (all[id] ? { ...all, [id]: { ...all[id], gone: true } } : all))
    }, COLLAPSE_MS)
  }, [])

  const unhide = useCallback((id: string) => {
    setHidden((all) => {
      const { [id]: _removed, ...rest } = all
      return rest
    })
  }, [])

  // The next list is the truth about this task, whatever it says.
  const settle = useCallback(
    (id: string) => {
      const from = requested.current + 1
      setHidden((all) => (all[id] ? { ...all, [id]: { ...all[id], clearFrom: from } } : all))
      void load()
    },
    [load]
  )

  const setState = useCallback(
    async (task: TodayTask, action: 'snooze' | 'dismiss', until?: SnoozeChoice) => {
      const id = taskId(task)
      const body = { enquiry_id: task.enquiry_id, task_key: task.key }
      const who = task.customer || task.job_number
      hide(id)
      const save = post('/api/today/state', { ...body, action, until })
      saves.current.set(id, save.catch(() => {}))

      const undo = async () => {
        unhide(id)
        try {
          // Wait for the first save so the restore cannot overtake it.
          await saves.current.get(id)
          await post('/api/today/state', { ...body, action: 'restore' })
        } catch (err) {
          toast.error(`Could not undo. ${message(err)}`)
        }
        void load()
      }
      const toastId = toast(`${until ? SNOOZED[until] : 'Marked as not needed'}: ${who}`, {
        duration: 8000,
        action: { label: 'Undo', onClick: () => void undo() },
      })

      try {
        await save
        // An undo in the meantime has already removed the entry, so this changes nothing.
        settle(id)
      } catch (err) {
        toast.dismiss(toastId)
        unhide(id)
        toast.error(`${who} is still on your list. ${message(err)}`)
      }
    },
    [hide, unhide, settle, load]
  )

  /** Runs an action against the server; true when it worked. */
  const run = useCallback(
    async (task: TodayTask, work: () => Promise<string>, removes: boolean) => {
      const id = taskId(task)
      setBusy(id)
      try {
        toast.success(await work())
        if (removes) {
          hide(id)
          settle(id)
        } else {
          void load()
        }
        return true
      } catch (err) {
        toast.error(message(err))
        void load()
        return false
      } finally {
        setBusy(null)
      }
    },
    [hide, settle, load]
  )

  const extend = (task: TodayTask) =>
    run(
      task,
      async () => {
        const data = await post<{ valid_until: string }>(`/api/quotations/${task.quotation_id}/extend`)
        return `Quote now runs until ${dayMonth(data.valid_until)}`
      },
      true
    )

  // A reminder does not finish the job, so the card stays.
  const remind = (task: TodayTask) =>
    run(
      task,
      async () => {
        await post(`/api/jobs/${task.enquiry_id}/remind`)
        return `Reminder sent to ${task.customer || 'the customer'}`
      },
      false
    )

  const markPaid = (task: TodayTask, method: string) =>
    run(
      task,
      async () => {
        await post(`/api/payments/${task.payment_id}/mark-paid`, { method })
        return `Payment recorded for ${task.customer || task.job_number}`
      },
      true
    )

  const markSent = async (tasks: TodayTask[]) => {
    setBusy(BULK)
    try {
      const { updated, skipped } = await post<{ updated: string[]; skipped: { id: string; reason: string }[] }>(
        '/api/today/mark-sent',
        { enquiry_ids: tasks.map((t) => t.enquiry_id) }
      )
      if (updated.length > 0) {
        toast.success(`${updated.length} ${updated.length === 1 ? 'job' : 'jobs'} marked as sent`)
        const moved = tasks.filter((t) => updated.includes(t.enquiry_id)).map(taskId)
        moved.forEach(hide)
        const from = requested.current + 1
        setHidden((all) => {
          const next = { ...all }
          for (const id of moved) if (next[id]) next[id] = { ...next[id], clearFrom: from }
          return next
        })
      }
      if (skipped.length > 0) {
        const name = (id: string) => {
          const task = tasks.find((t) => t.enquiry_id === id)
          return task?.customer || task?.job_number || 'A job'
        }
        toast.error(`${skipped.length} not changed`, {
          description: skipped.map((s) => `${name(s.id)}: ${s.reason}`).join(' '),
          duration: 15000,
        })
      }
    } catch (err) {
      toast.error(message(err))
    } finally {
      setBusy(null)
      void load()
    }
  }

  return { list, loadedAt, failed, hidden, busy, reload: load, setState, extend, remind, markPaid, markSent }
}
