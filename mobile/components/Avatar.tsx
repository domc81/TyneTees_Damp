import { router } from 'expo-router'
import { StyleSheet, View } from 'react-native'
import { PressableScale, Text } from '@/components/ui'
import { useTheme } from '@/theme'

export function Avatar({ initials, diameter }: { initials: string; diameter: number }) {
  const { colors, radius, size } = useTheme()
  const large = diameter > size.target
  return (
    <View
      style={[
        styles.center,
        { width: diameter, height: diameter, borderRadius: radius.pill, backgroundColor: colors.accentSoft },
      ]}
    >
      <Text variant={large ? 'title' : 'bodyStrong'} color="accentInk" maxFontSizeMultiplier={1}>
        {initials}
      </Text>
    </View>
  )
}

export function AccountButton({ initials }: { initials: string }) {
  const { size } = useTheme()
  return (
    <PressableScale
      testID="account-button"
      accessibilityRole="button"
      accessibilityLabel="Account"
      haptic="tap"
      onPress={() => router.push('/account')}
      style={[styles.center, { width: size.targetSm, height: size.targetSm }]}
    >
      <Avatar initials={initials} diameter={size.chip} />
    </PressableScale>
  )
}

const styles = StyleSheet.create({ center: { alignItems: 'center', justifyContent: 'center' } })
