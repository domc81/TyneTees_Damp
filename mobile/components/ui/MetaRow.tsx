import type { LucideIcon } from 'lucide-react-native'
import type { ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'
import { useTheme } from '@/theme'
import { Text } from './Text'

export type MetaRowProps = {
  icon: LucideIcon
  children: ReactNode
  /** On the navy surfaces */
  onHero?: boolean
  numberOfLines?: number
  testID?: string
}

export function MetaRow({ icon: Icon, children, onHero = false, numberOfLines = 2, testID }: MetaRowProps) {
  const { colors, space, size, type } = useTheme()
  return (
    <View testID={testID} style={[styles.row, { gap: space.sm }]}>
      {/* Level with the first line of text */}
      <View style={[styles.icon, { height: type.body.lineHeight }]}>
        <Icon size={size.icon.sm} color={onHero ? colors.hero.inkMuted : colors.inkMuted} />
      </View>
      <Text color={onHero ? 'heroInkMuted' : 'inkMuted'} numberOfLines={numberOfLines} style={styles.text}>
        {children}
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start' },
  icon: { justifyContent: 'center' },
  text: { flex: 1 },
})
