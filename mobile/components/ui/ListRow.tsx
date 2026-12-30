import { ChevronRight, type LucideIcon } from 'lucide-react-native'
import type { ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'
import { useTheme, type Tone } from '@/theme'
import { Numeral } from './Numeral'
import { PressableScale } from './PressableScale'
import { Text } from './Text'

export type ListRowProps = {
  title: string
  subtitle?: string
  /** Shown in a tile at the start of the row */
  icon?: LucideIcon
  tone?: Tone
  /** A figure before the chevron */
  value?: string
  trailing?: ReactNode
  /** Line under the row, starting where the text does. For all but the last of a group. */
  divider?: boolean
  /** Defaults to true when the row is pressable */
  chevron?: boolean
  onPress?: () => void
  accessibilityLabel?: string
  testID?: string
}

export function ListRow(props: ListRowProps) {
  const { title, subtitle, icon: Icon, tone, value, trailing, onPress, testID } = props
  const { colors, radius, space, size } = useTheme()
  const style = [
    styles.row,
    { minHeight: size.row, gap: space.lg, paddingHorizontal: space.lg, paddingVertical: space.md },
  ]
  const content = (
    <>
      {Icon ? (
        <View
          style={[
            styles.tile,
            { width: size.tile, height: size.tile, borderRadius: radius.tile, backgroundColor: colors.sunken },
          ]}
        >
          <Icon size={size.icon.md} color={tone ? colors.tone[tone].solid : colors.inkMuted} />
        </View>
      ) : null}
      <View style={[styles.text, { gap: space.xxs }]}>
        <Text variant="bodyStrong">{title}</Text>
        {subtitle ? (
          <Text variant="label" color="inkMuted">
            {subtitle}
          </Text>
        ) : null}
      </View>
      {value !== undefined ? <Numeral value={value} size="small" /> : null}
      {trailing}
      {(props.chevron ?? !!onPress) ? <ChevronRight size={size.icon.chevron} color={colors.chevron} /> : null}
      {props.divider ? (
        <View
          pointerEvents="none"
          style={[
            styles.divider,
            {
              left: Icon ? space.lg * 2 + size.tile : space.lg,
              height: size.hairline,
              backgroundColor: colors.separator,
            },
          ]}
        />
      ) : null}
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
    <PressableScale
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={props.accessibilityLabel ?? [title, subtitle, value].filter(Boolean).join(', ')}
      kind="none"
      haptic="tap"
      onPress={onPress}
      style={(pressed) => [style, pressed && { backgroundColor: colors.sunken }]}
    >
      {content}
    </PressableScale>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  tile: { alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1 },
  divider: { position: 'absolute', right: 0, bottom: 0 },
})
