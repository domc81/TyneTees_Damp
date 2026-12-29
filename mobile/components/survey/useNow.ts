import { useEffect, useState } from 'react'
import { AppState } from 'react-native'

/** The current date, refreshed at midnight and whenever the app comes forward. */
export function useNow() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>
    const tick = () => {
      clearTimeout(timer)
      const at = new Date()
      setNow(at)
      const midnight = new Date(at.getFullYear(), at.getMonth(), at.getDate() + 1, 0, 0, 1)
      timer = setTimeout(tick, midnight.getTime() - at.getTime())
    }
    tick()
    const sub = AppState.addEventListener('change', (next) => next === 'active' && tick())
    return () => {
      clearTimeout(timer)
      sub.remove()
    }
  }, [])
  return now
}
