'use client'

import { useCallback, useEffect, useState } from 'react'
import type { SetupItem } from './checklist'

export function useSetup() {
  const [items, setItems] = useState<SetupItem[] | null>(null)
  const [failed, setFailed] = useState(false)

  const load = useCallback(async () => {
    setFailed(false)
    try {
      const res = await fetch('/api/admin/setup')
      if (!res.ok) throw new Error(`setup ${res.status}`)
      setItems((await res.json()).items)
    } catch (err) {
      console.error('Setup checklist failed:', err)
      setFailed(true)
    }
  }, [])
  useEffect(() => void load(), [load])

  return { items, failed, reload: load }
}
