import type { ReactNode } from 'react'
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native'
import { useTheme } from '@/theme'
import { GradientFill } from './GradientFill'

/** A fade to dark along the bottom of a photo, under its caption. The parent clips it. */
export function Scrim({ height, children, style }: { height?: number; children?: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { colors, size, space } = useTheme()
  return (
    <View pointerEvents="box-none" style={[styles.scrim, { minHeight: height ?? size.scrim, padding: space.md }, style]}>
      <GradientFill
        to="bottom"
        stops={[
          { offset: 0, color: colors.shade, opacity: 0 },
          { offset: 1, color: colors.shade, opacity: 0.55 },
        ]}
      />
      {children}
    </View>
  )
}

const styles = StyleSheet.create({
  scrim: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },
})
