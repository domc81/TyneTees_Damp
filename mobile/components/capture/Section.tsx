import type { ReactNode } from 'react'
import { View } from 'react-native'
import { Card, Text } from '@/components/ui'
import { useTheme } from '@/theme'

/** One question: its heading, then a card holding the answers. */
export function Section({
  title,
  hint,
  children,
  testID,
}: {
  title: string
  /** Short aside such as "optional" or "2 of 3" */
  hint?: string
  children: ReactNode
  testID?: string
}) {
  const { space } = useTheme()
  return (
    <View testID={testID} style={{ gap: space.md }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: space.md }}>
        <Text variant="heading" accessibilityRole="header" style={{ flexGrow: 1, flexShrink: 1 }}>
          {title}
        </Text>
        {hint ? (
          <Text variant="caption" color="inkSubtle">
            {hint}
          </Text>
        ) : null}
      </View>
      <Card style={{ gap: space.md }}>{children}</Card>
    </View>
  )
}
