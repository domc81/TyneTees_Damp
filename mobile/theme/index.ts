import { useColorScheme, type ViewStyle } from 'react-native'
import { palette, type Scheme } from './colors'
import { elevationFor, fontScale, gap, motion, radius, size, space, type, unitType } from './tokens'

export * from './colors'
export * from './contrast'
export { fonts } from './fonts'
export * from './motion'
export * from './tokens'

const build = (scheme: Scheme) => {
  const colors = palette[scheme]
  const elevation = elevationFor(scheme, colors)
  return {
    scheme,
    colors,
    elevation,
    /** A level's background, shadow and edge in one spread. Put it before any state border. */
    level: {
      flat: { backgroundColor: colors.ground },
      raised: { backgroundColor: colors.surface, ...elevation.raised },
      floating: { backgroundColor: colors.surface2, ...elevation.floating },
      overlay: { backgroundColor: colors.surface3, ...elevation.overlay },
    } satisfies Record<string, ViewStyle>,
    type,
    unitType,
    fontScale,
    space,
    gap,
    radius,
    size,
    motion,
  }
}

const themes = { light: build('light'), dark: build('dark') }

export type Theme = ReturnType<typeof build>

export function useTheme(): Theme {
  return themes[useColorScheme() === 'dark' ? 'dark' : 'light']
}
