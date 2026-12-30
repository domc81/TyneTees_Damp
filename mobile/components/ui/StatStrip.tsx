import type { LucideIcon } from 'lucide-react-native'
import { StyleSheet, View } from 'react-native'
import { useTheme, type Tone } from '@/theme'
import { Card } from './Card'
import { Numeral } from './Numeral'
import { Text } from './Text'

export type Stat = {
  value: string | number
  unit?: string
  caption: string
  icon?: LucideIcon
  tone?: Tone
  testID?: string
}

export function StatStrip({ items, testID }: { items: Stat[]; testID?: string }) {
  const { colors, radius, space, size } = useTheme()
  return (
    <Card testID={testID} padding="none" style={[styles.row, { gap: 0, borderRadius: radius.card - space.xs }]}>
      {items.map((s, i) => {
        const Icon = s.icon
        return (
          <View
            key={s.caption}
            testID={s.testID}
            accessible
            accessibilityLabel={`${s.value}${s.unit ? ` ${s.unit}` : ''} ${s.caption}`}
            style={[
              styles.cell,
              { paddingVertical: space.md, paddingHorizontal: space.xs, gap: space.xxs },
              i ? { borderLeftWidth: size.hairline, borderLeftColor: colors.separator } : null,
            ]}
          >
            {Icon ? <Icon size={size.icon.sm} color={s.tone ? colors.tone[s.tone].solid : colors.inkMuted} /> : null}
            <Numeral value={s.value} unit={s.unit} color={s.tone ?? 'ink'} style={styles.figure} />
            <Text variant="overline" color="inkSubtle" style={styles.center}>
              {s.caption}
            </Text>
          </View>
        )
      })}
    </Card>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  cell: { flex: 1, minWidth: 0, alignItems: 'center' },
  figure: { flexWrap: 'wrap', justifyContent: 'center' },
  center: { textAlign: 'center' },
})
