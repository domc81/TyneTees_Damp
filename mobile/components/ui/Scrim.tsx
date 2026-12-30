import { useId, type ReactNode } from 'react'
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native'
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg'
import { useTheme } from '@/theme'

/** A fade to dark along the bottom of a photo, under its caption. The parent clips it. */
export function Scrim({ height, children, style }: { height?: number; children?: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { colors, size, space } = useTheme()
  const id = `scrim${useId().replace(/:/g, '')}`
  return (
    <View pointerEvents="box-none" style={[styles.scrim, { minHeight: height ?? size.scrim, padding: space.md }, style]}>
      <Svg width="100%" height="100%" style={StyleSheet.absoluteFill} pointerEvents="none">
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={colors.shade} stopOpacity={0} />
            <Stop offset="1" stopColor={colors.shade} stopOpacity={0.55} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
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
