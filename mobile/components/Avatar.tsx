import { router } from 'expo-router'
import { Pressable, StyleSheet, View } from 'react-native'
import { Text } from '@/components/ui'
import { useTheme } from '@/theme'

export function AccountButton({ initials }: { initials: string }) {
  const { colors, radius, size } = useTheme()
  return (
    <Pressable
      testID="account-button"
      accessibilityRole="button"
      accessibilityLabel="Account"
      onPress={() => router.push('/account')}
      style={({ pressed }) => [
        styles.center,
        { width: size.targetSm, height: size.targetSm, opacity: pressed ? 0.6 : 1 },
      ]}
    >
      <View
        style={[
          styles.center,
          { width: size.avatar, height: size.avatar, borderRadius: radius.pill, backgroundColor: colors.accentSoft },
        ]}
      >
        <Text variant="label" color="accentInk" maxFontSizeMultiplier={1}>
          {initials}
        </Text>
      </View>
    </Pressable>
  )
}

const styles = StyleSheet.create({ center: { alignItems: 'center', justifyContent: 'center' } })
