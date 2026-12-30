import { useEffect, useState } from 'react'
import { AppState } from 'react-native'

/** The current date, refreshed on each new minute and whenever the app comes forward. */
export function useNow() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>
    const tick = () => {
      clearTimeout(timer)
      const at = new Date()
      setNow(at)
      timer = setTimeout(tick, 60000 - (at.getSeconds() * 1000 + at.getMilliseconds()))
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
