import { Children, type ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'
import { Card, Text } from '@/components/ui'
import { useTheme } from '@/theme'

type Props = { title?: string; trailing?: ReactNode; children: ReactNode }

/** A plain heading over one surface of rows divided by hairlines. */
export function Group({ title, trailing, children }: Props) {
  const { colors, space } = useTheme()
  return (
    <View style={{ gap: space.md }}>
      {title ? (
        <View style={[styles.head, { gap: space.sm }]}>
          <Text variant="heading" accessibilityRole="header" style={styles.title}>
            {title}
          </Text>
          {trailing}
        </View>
      ) : null}
      <Card padding="none" style={styles.flush}>
        {Children.toArray(children).map((child, i) => (
          <View
            key={i}
            style={i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.separator }}
          >
            {child}
          </View>
        ))}
      </Card>
    </View>
  )
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center' },
  title: { flex: 1 },
  flush: { gap: 0 },
})
