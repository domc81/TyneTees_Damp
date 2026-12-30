'use client'

import { useEffect, useRef, useState } from 'react'
import type { TodayTask } from '@/lib/today'
import { focusRing, money } from './format'

const METHODS = [
  ['bank_transfer', 'Bank transfer'],
  ['card_phone', 'Card over the phone'],
  ['cash', 'Cash'],
  ['cheque', 'Cheque'],
]

interface MarkPaidDialogProps {
  task: Pick<TodayTask, 'money' | 'customer'>
  busy: boolean
  onConfirm: (method: string) => void
  onCancel: () => void
}

export function MarkPaidDialog({ task, busy, onConfirm, onCancel }: MarkPaidDialogProps) {
  const [method, setMethod] = useState('')
  const first = useRef<HTMLInputElement>(null)
  const deposit = task.money?.label === 'Deposit'

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null
    first.current?.focus()
    return () => opener?.focus()
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onCancel])

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="mark-paid-title">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onCancel} />
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (method) onConfirm(method)
        }}
        className="relative max-h-full w-full max-w-md space-y-5 overflow-y-auto rounded-2xl border border-white/15 p-6"
        style={{ background: 'var(--tt-modal-bg)', boxShadow: 'var(--tt-modal-shadow)' }}
      >
        <div>
          <h2 id="mark-paid-title" className="text-lg font-bold text-white">
            Mark {deposit ? 'the deposit of ' : ''}
            {task.money ? money(task.money.amount) : 'the fee'} as paid
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-white/70">
            {task.customer || 'The customer'} ·{' '}
            {deposit
              ? 'This only records the payment. No email is sent to the customer.'
              : 'The customer gets their booking confirmation by email.'}
          </p>
        </div>
        <fieldset>
          <legend className="mb-2 text-sm font-medium text-white">How was it paid?</legend>
          {METHODS.map(([value, label], i) => (
            <label key={value} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl px-2 text-sm text-white/90 hover:bg-white/5">
              <input
                ref={i === 0 ? first : undefined}
                type="radio"
                name="method"
                value={value}
                checked={method === value}
                onChange={() => setMethod(value)}
                className="h-4 w-4 accent-brand-500"
              />
              {label}
            </label>
          ))}
        </fieldset>
        <div className="flex gap-3">
          <button type="button" onClick={onCancel} className={`btn-secondary min-h-11 flex-1 text-sm ${focusRing}`}>
            Cancel
          </button>
          <button type="submit" disabled={!method || busy} className={`btn-primary min-h-11 flex-1 text-sm ${focusRing}`}>
            {busy ? 'Saving...' : 'Mark paid'}
          </button>
        </div>
      </form>
    </div>
  )
}
