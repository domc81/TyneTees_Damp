import { Children, type ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'
import { Card, Text } from '@/components/ui'
import { useTheme } from '@/theme'

/** A plain heading over one surface of rows divided by hairlines. */
export function Group({ title, children }: { title?: string; children: ReactNode }) {
  const { colors, space } = useTheme()
  return (
    <View style={{ gap: space.md }}>
      {title ? (
        <Text variant="heading" accessibilityRole="header">
          {title}
        </Text>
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

const styles = StyleSheet.create({ flush: { gap: 0 } })
