import { useColorScheme } from 'react-native'
import { palette, type Scheme } from './colors'
import { elevation, fontScale, gap, motion, radius, size, space, type } from './tokens'

export * from './colors'
export * from './contrast'
export * from './tokens'

const build = (scheme: Scheme) => ({
  scheme,
  colors: palette[scheme],
  elevation: elevation[scheme],
  type,
  fontScale,
  space,
  gap,
  radius,
  size,
  motion,
})

const themes = { light: build('light'), dark: build('dark') }

export type Theme = ReturnType<typeof build>

export function useTheme(): Theme {
  return themes[useColorScheme() === 'dark' ? 'dark' : 'light']
}
