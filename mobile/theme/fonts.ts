import type { TextStyle } from 'react-native'

export type Weight = '400' | '500' | '600' | '700'

const family: Record<Weight, string> = {
  400: 'Inter-Regular',
  500: 'Inter-Medium',
  600: 'Inter-SemiBold',
  700: 'Inter-Bold',
}

/** Each weight is its own family, because Android cannot pick a weight inside a font loaded at run time. */
export const face = (weight: Weight, display = false): TextStyle => ({
  fontFamily: display ? 'InterDisplay-SemiBold' : family[weight],
})

/** Loaded once in app/_layout.tsx. They are plain assets, so they ship in an update. */
export const fonts = {
  'Inter-Regular': require('@/assets/fonts/Inter-Regular.ttf'),
  'Inter-Medium': require('@/assets/fonts/Inter-Medium.ttf'),
  'Inter-SemiBold': require('@/assets/fonts/Inter-SemiBold.ttf'),
  'Inter-Bold': require('@/assets/fonts/Inter-Bold.ttf'),
  'InterDisplay-SemiBold': require('@/assets/fonts/InterDisplay-SemiBold.ttf'),
}
