import { ChevronRight, type LucideIcon } from 'lucide-react-native'
import type { ReactNode } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { useTheme, type Tone } from '@/theme'
import { haptics } from './haptics'
import { Text } from './Text'

export type ListRowProps = {
  title: string
  subtitle?: string
  icon?: LucideIcon
  tone?: Tone
  trailing?: ReactNode
  /** Defaults to true when the row is pressable */
  chevron?: boolean
  onPress?: () => void
  accessibilityLabel?: string
  testID?: string
}

export function ListRow(props: ListRowProps) {
  const { title, subtitle, icon: Icon, tone, trailing, onPress, testID } = props
  const { colors, space, size } = useTheme()
  const style = [
    styles.row,
    { minHeight: size.target, gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.md },
  ]
  const content = (
    <>
      {Icon ? <Icon size={size.icon.lg} color={tone ? colors.tone[tone].solid : colors.inkMuted} /> : null}
      <View style={[styles.text, { gap: space.xxs }]}>
        <Text>{title}</Text>
        {subtitle ? (
          <Text variant="label" color="inkMuted">
            {subtitle}
          </Text>
        ) : null}
      </View>
      {trailing}
      {(props.chevron ?? !!onPress) ? <ChevronRight size={size.icon.md} color={colors.inkMuted} /> : null}
    </>
  )
  if (!onPress) {
    return (
      <View testID={testID} style={style}>
        {content}
      </View>
    )
  }
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={props.accessibilityLabel ?? [title, subtitle].filter(Boolean).join(', ')}
      onPress={() => {
        haptics.tap()
        onPress()
      }}
      style={({ pressed }) => [style, pressed && { backgroundColor: colors.sunken }]}
    >
      {content}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  text: { flex: 1 },
})
