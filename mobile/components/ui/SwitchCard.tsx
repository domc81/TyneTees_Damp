import type { ReactNode } from 'react'
import { Pressable, StyleSheet, Switch, View } from 'react-native'
import Animated, { FadeIn, LinearTransition, useReducedMotion } from 'react-native-reanimated'
import { useTheme } from '@/theme'
import { haptics } from './haptics'
import { Text } from './Text'

export type SwitchCardProps = {
  title: string
  description?: string
  value: boolean
  onValueChange: (value: boolean) => void
  /** Shown while on. Their data must live in the parent: switching off only hides them. */
  children?: ReactNode
  /** Greyed summary of what is kept while off */
  offSummary?: string
  testID?: string
}

export function SwitchCard({ title, description, value, onValueChange, children, offSummary, testID }: SwitchCardProps) {
  const { colors, radius, space, size, elevation, motion } = useTheme()
  const reduced = useReducedMotion()
  const toggle = (next: boolean) => {
    haptics.select()
    onValueChange(next)
  }
  const pad = space.xl - space.xs
  return (
    <Animated.View
      layout={reduced ? undefined : LinearTransition.duration(motion.duration.base)}
      style={{ backgroundColor: colors.surface, borderRadius: radius.card, ...elevation.raised }}
    >
      <Pressable
        testID={testID}
        accessibilityRole="switch"
        accessibilityLabel={title}
        accessibilityHint={description}
        accessibilityState={{ checked: value }}
        onPress={() => toggle(!value)}
        style={({ pressed }) => [
          styles.header,
          {
            minHeight: size.key,
            padding: pad,
            gap: space.lg,
            borderRadius: radius.card,
            backgroundColor: pressed ? colors.sunken : 'transparent',
          },
        ]}
      >
        <View style={[styles.text, { gap: space.xxs }]}>
          <Text variant="bodyStrong">{title}</Text>
          {description ? (
            <Text variant="label" color="inkMuted">
              {description}
            </Text>
          ) : null}
          {!value && offSummary ? (
            <Text variant="caption" color="inkMuted">
              {offSummary}
            </Text>
          ) : null}
        </View>
        {/* The row is the accessible control; the native switch is its picture */}
        <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
          <Switch
            value={value}
            onValueChange={toggle}
            trackColor={{ false: colors.sunken, true: colors.accent }}
            thumbColor={colors.onAccent}
            ios_backgroundColor={colors.sunken}
          />
        </View>
      </Pressable>
      {value && children ? (
        <Animated.View
          entering={reduced ? undefined : FadeIn.duration(motion.duration.base)}
          style={{ paddingHorizontal: pad, paddingBottom: pad, gap: space.md }}
        >
          {children}
        </Animated.View>
      ) : null}
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center' },
  text: { flex: 1 },
})
