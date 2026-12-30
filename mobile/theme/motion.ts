import { useMemo } from 'react'
import { Easing, useReducedMotion, withSpring, withTiming } from 'react-native-reanimated'
import { motion } from './tokens'

export type SpringName = keyof typeof motion.spring

type Done = (finished?: boolean) => void

/**
 * Movement that respects the reduced-motion setting. `spring` and `timing` are for position
 * and size, and jump when motion is reduced; `fade` is for opacity, and stays brief.
 */
export function useMotion() {
  const reduced = useReducedMotion()
  return useMemo(() => {
    const { fast } = motion.duration
    const ease = () => Easing.out(Easing.cubic)
    // A callback still has to fire when there is nothing to watch
    const jump = (to: number, done?: Done) => (done ? withTiming(to, { duration: 1 }, done) : to)
    return {
      ...motion,
      reduced,
      spring: (name: SpringName) => (to: number, done?: Done) =>
        reduced ? jump(to, done) : withSpring(to, motion.spring[name], done),
      timing: (ms: number) => (to: number, done?: Done) =>
        reduced ? jump(to, done) : withTiming(to, { duration: ms, easing: ease() }, done),
      fade: (to: number, ms: number = fast, done?: Done) =>
        withTiming(to, { duration: reduced ? Math.min(ms, fast) : ms, easing: ease() }, done),
    }
  }, [reduced])
}
