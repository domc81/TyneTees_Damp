import type { ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { BridgeMark } from '@/components/ui'
import { useTheme } from '@/theme'

/** The brand on a bare ground: lock screen and app-switcher preview. */
export function Cover({ children }: { children?: ReactNode }) {
  const { colors, space, size, gap } = useTheme()
  const insets = useSafeAreaInsets()
  return (
    <View
      style={[
        styles.fill,
        {
          backgroundColor: colors.ground,
          gap: space.xxxl,
          paddingHorizontal: gap.gutter,
          paddingBottom: insets.bottom,
          paddingTop: insets.top,
        },
      ]}
    >
      <BridgeMark wordmark width={size.illustration.width} />
      {children}
    </View>
  )
}

const styles = StyleSheet.create({ fill: { flex: 1, alignItems: 'center', justifyContent: 'center' } })
