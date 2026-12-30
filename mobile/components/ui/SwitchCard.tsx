import type { LucideIcon } from 'lucide-react-native'
import { useEffect, type ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'
import Animated, { FadeIn, LinearTransition, useAnimatedStyle, useSharedValue } from 'react-native-reanimated'
import { useMotion, useTheme } from '@/theme'
import { PressableScale } from './PressableScale'
import { Text } from './Text'

export type SwitchCardProps = {
  title: string
  description?: string
  icon?: LucideIcon
  value: boolean
  onValueChange: (value: boolean) => void
  /** Shown while on. Their data must live in the parent: switching off only hides them. */
  children?: ReactNode
  /** Greyed summary of what is kept while off */
  offSummary?: string
  testID?: string
}

export function SwitchCard(props: SwitchCardProps) {
  const { title, description, icon: Icon, value, onValueChange, children, offSummary, testID } = props
  const { colors, radius, space, size } = useTheme()
  const motion = useMotion()
  return (
    <Animated.View
      collapsable={false}
      layout={motion.reduced ? undefined : LinearTransition.duration(motion.duration.base)}
      style={{
        backgroundColor: value ? colors.accentSoft : colors.surface,
        borderRadius: radius.lg,
        borderWidth: value ? size.border : size.hairline,
        borderColor: value ? colors.accent : colors.hairline,
      }}
    >
      <PressableScale
        testID={testID}
        accessibilityRole="switch"
        accessibilityLabel={title}
        accessibilityHint={description}
        accessibilityState={{ checked: value }}
        kind="none"
        haptic="select"
        onPress={() => onValueChange(!value)}
        style={(pressed) => [
          styles.header,
          {
            minHeight: size.switchRow,
            padding: space.lg,
            gap: space.md,
            borderRadius: radius.lg,
            backgroundColor: pressed ? colors.pressWash : 'transparent',
          },
        ]}
      >
        {Icon ? (
          <View
            collapsable={false}
            style={[
              styles.tile,
              {
                width: size.tile,
                height: size.tile,
                borderRadius: radius.tile,
                backgroundColor: value ? colors.accent : colors.sunken,
              },
            ]}
          >
            <Icon size={size.icon.md} color={value ? colors.onAccent : colors.inkMuted} />
          </View>
        ) : null}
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
        <SwitchTrack value={value} />
      </PressableScale>
      {value && children ? (
        <Animated.View
          collapsable={false}
          entering={FadeIn.duration(motion.reduced ? motion.duration.fast : motion.duration.base)}
          style={{
            marginHorizontal: space.lg,
            paddingTop: space.lg,
            paddingBottom: space.lg,
            gap: space.md,
            borderTopWidth: size.hairline,
            borderTopColor: colors.separator,
          }}
        >
          {children}
        </Animated.View>
      ) : null}
    </Animated.View>
  )
}

// A picture of a switch: the row around it is the control
export function SwitchTrack({ value }: { value: boolean }) {
  const { colors, radius, space, size, elevation } = useTheme()
  const motion = useMotion()
  const { width, height, thumb } = size.switchTrack
  const progress = useSharedValue(value ? 1 : 0)
  useEffect(() => {
    progress.set(motion.spring('snappy')(value ? 1 : 0))
  }, [value, motion, progress])
  const fill = useAnimatedStyle(() => ({ opacity: progress.get() }))
  const travel = width - thumb - 2 * space.xxs
  const slide = useAnimatedStyle(() => ({ transform: [{ translateX: travel * progress.get() }] }))
  return (
    <View
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={{ width, height, borderRadius: radius.pill, backgroundColor: colors.faint, padding: space.xxs }}
    >
      <Animated.View
        collapsable={false}
        style={[StyleSheet.absoluteFill, { borderRadius: radius.pill, backgroundColor: colors.accent }, fill]}
      />
      <Animated.View
        collapsable={false}
        style={[
          { width: thumb, height: thumb, borderRadius: radius.pill, backgroundColor: colors.onAccent },
          elevation.thumb,
          slide,
        ]}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center' },
  tile: { alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1 },
})
