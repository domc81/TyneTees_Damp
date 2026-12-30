import { useEffect, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated'
import { useMotion, useTheme } from '@/theme'
import { haptics } from './haptics'
import { PressableScale } from './PressableScale'
import { Text } from './Text'

export type Segment<T extends string> = { value: T; label: string; count?: number; testID?: string }

export type SegmentedControlProps<T extends string> = {
  options: Segment<T>[]
  value: T
  onChange: (value: T) => void
  accessibilityLabel?: string
  testID?: string
}

export function SegmentedControl<T extends string>(props: SegmentedControlProps<T>) {
  const { options, value, onChange, testID } = props
  const { colors, radius, space, size, elevation } = useTheme()
  const motion = useMotion()
  const [width, setWidth] = useState(0)
  const each = width ? (width - space.xs * 2) / options.length : 0
  const index = Math.max(
    0,
    options.findIndex((o) => o.value === value)
  )
  const x = useSharedValue(0)
  useEffect(() => {
    x.set(motion.spring('snappy')(index * each))
  }, [index, each, motion, x])
  const slide = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }))

  return (
    <View
      testID={testID}
      collapsable={false}
      accessibilityRole="tablist"
      accessibilityLabel={props.accessibilityLabel}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={[styles.track, { padding: space.xs, borderRadius: radius.md, backgroundColor: colors.sunken }]}
    >
      {each ? (
        <Animated.View
          collapsable={false}
          pointerEvents="none"
          style={[
            styles.thumb,
            {
              top: space.xs,
              bottom: space.xs,
              left: space.xs,
              width: each,
              borderRadius: radius.sm,
              backgroundColor: colors.surface3,
              ...elevation.thumb,
            },
            slide,
          ]}
        />
      ) : null}
      {options.map((o) => {
        const selected = o.value === value
        return (
          <PressableScale
            key={o.value}
            testID={o.testID ?? (testID && `${testID}-${o.value}`)}
            kind="none"
            accessibilityRole="tab"
            accessibilityLabel={o.count === undefined ? o.label : `${o.label}, ${o.count}`}
            accessibilityState={{ selected }}
            hitSlop={{ top: space.sm, bottom: space.sm }}
            onPress={() => {
              if (selected) return
              haptics.select()
              onChange(o.value)
            }}
            style={[styles.segment, { minHeight: size.segment - space.xs * 2, gap: space.xs, padding: space.xs }]}
          >
            <Text variant="label" color={selected ? 'ink' : 'inkMuted'} style={styles.label}>
              {o.label}
            </Text>
            {o.count ? (
              <View
                style={[
                  styles.dot,
                  {
                    minWidth: size.badge,
                    minHeight: size.badge,
                    paddingHorizontal: space.xs,
                    borderRadius: radius.pill,
                    backgroundColor: colors.accentSoft,
                  },
                ]}
              >
                <Text variant="caption" color="accentInk">
                  {o.count}
                </Text>
              </View>
            ) : null}
          </PressableScale>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  track: { flexDirection: 'row', alignItems: 'stretch' },
  thumb: { position: 'absolute' },
  segment: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', flexWrap: 'wrap' },
  label: { textAlign: 'center', flexShrink: 1 },
  dot: { alignItems: 'center', justifyContent: 'center' },
})
