import type { ReactNode } from 'react'
import { Card, Text } from '@/components/ui'
import { useTheme } from '@/theme'

/** One card holding related choices under a short heading. */
export function Section({ title, children, testID }: { title: string; children: ReactNode; testID?: string }) {
  const { space } = useTheme()
  return (
    <Card testID={testID} style={{ gap: space.md }}>
      <Text variant="heading" accessibilityRole="header">
        {title}
      </Text>
      {children}
    </Card>
  )
}
