import { StatusBar } from 'expo-status-bar'
import type { ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { BridgeMark, HeroFill } from '@/components/ui'
import { useTheme } from '@/theme'

type Props = {
  /** Replaces the large mark with wordmark in the middle of the screen */
  centre?: ReactNode
  /** Pinned at the bottom */
  children?: ReactNode
}

/** The brand on navy: lock screen and app-switcher preview. */
export function Cover({ centre, children }: Props) {
  const { colors, space, size, gap } = useTheme()
  const insets = useSafeAreaInsets()
  return (
    <View
      style={[
        styles.fill,
        {
          backgroundColor: colors.hero.from,
          paddingHorizontal: gap.gutter,
          paddingBottom: insets.bottom + space.lg,
          paddingTop: insets.top,
        },
      ]}
    >
      <StatusBar style="light" />
      <HeroFill />
      <View style={[styles.fill, styles.middle, { gap: space.xxxl }]}>
        {centre ?? <BridgeMark wordmark tone="white" width={size.illustration.width} />}
      </View>
      {children}
    </View>
  )
}

const styles = StyleSheet.create({ fill: { flex: 1 }, middle: { alignItems: 'center', justifyContent: 'center' } })
