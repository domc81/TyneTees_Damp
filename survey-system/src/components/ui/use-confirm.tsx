'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { ConfirmDialog } from './confirm-dialog'

interface Question {
  title: string
  message: string
  confirmLabel?: string
  cancelLabel?: string
  danger?: boolean
}

/** Awaitable ConfirmDialog: render `dialog` once, then `if (!(await ask({...}))) return`. */
export function useConfirm() {
  const [question, setQuestion] = useState<Question | null>(null)
  const resolver = useRef<((yes: boolean) => void) | null>(null)

  const settle = useCallback((yes: boolean) => {
    resolver.current?.(yes)
    resolver.current = null
    setQuestion(null)
  }, [])

  // Leaving the screen with the question open counts as "no".
  useEffect(() => () => resolver.current?.(false), [])

  const ask = useCallback((next: Question) => new Promise<boolean>((resolve) => {
    resolver.current?.(false)
    resolver.current = resolve
    setQuestion(next)
  }), [])

  const cancel = useCallback(() => settle(false), [settle])

  const dialog = (
    <ConfirmDialog
      {...(question ?? { title: '', message: '' })}
      open={question !== null}
      onConfirm={() => settle(true)}
      onCancel={cancel}
    />
  )

  return { confirm: ask, dialog }
}
