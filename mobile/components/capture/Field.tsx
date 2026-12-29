import type { ReactNode } from 'react'
import { View } from 'react-native'
import { Text } from '@/components/ui'
import { useTheme } from '@/theme'

export type FieldProps = { label: string; help?: string; required?: boolean; children: ReactNode }

export function Field({ label, help, required, children }: FieldProps) {
  const { space } = useTheme()
  return (
    <View style={{ gap: space.sm }}>
      <View style={{ gap: space.xxs }}>
        <Text variant="bodyStrong">{label}</Text>
        {help || required ? (
          <Text variant="caption" color="inkMuted">
            {[required ? 'Needed' : '', help].filter(Boolean).join('. ')}
          </Text>
        ) : null}
      </View>
      {children}
    </View>
  )
}
