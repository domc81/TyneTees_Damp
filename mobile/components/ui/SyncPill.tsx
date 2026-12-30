import { Check, CloudOff, CloudUpload, LogIn, RefreshCw, TriangleAlert, type LucideIcon } from 'lucide-react-native'
import { useEffect, useState } from 'react'
import { Animated as NativeAnimated, Easing, Pressable, StyleSheet, View } from 'react-native'
import Animated, { FadeIn } from 'react-native-reanimated'
import { useMotion, useTheme } from '@/theme'
import { Text } from './Text'

export type SyncState = 'synced' | 'syncing' | 'waiting' | 'offline' | 'attention' | 'signed_out'

export type SyncPillProps = { state: SyncState; waiting: number; onPress?: () => void; testID?: string }

export function syncText(state: SyncState, waiting: number): string {
  switch (state) {
    case 'synced':
      return 'All sent to the office'
    case 'syncing':
      return 'Sending…'
    case 'waiting':
      return waiting > 0 ? `Saved on this phone · ${waiting} to send` : 'All sent to the office'
    case 'offline':
      return waiting > 0
        ? `Saved on this phone · ${waiting} waiting for signal`
        : 'Offline · everything is saved'
    case 'attention':
      return `${waiting} ${waiting === 1 ? 'needs' : 'need'} attention`
    case 'signed_out':
      return `Sign in to send · ${waiting} waiting`
  }
}

const ICONS: Record<SyncState, LucideIcon> = {
  synced: Check,
  syncing: RefreshCw,
  waiting: CloudUpload,
  offline: CloudOff,
  attention: TriangleAlert,
  signed_out: LogIn,
}

/** Nothing left to send, so it only needs a quiet line. */
const isQuiet = (state: SyncState, waiting: number) => state === 'synced' || (state === 'waiting' && waiting <= 0)

function useSkin(state: SyncState) {
  const { colors } = useTheme()
  return state === 'attention' || state === 'signed_out'
    ? { soft: colors.tone.amber.soft, ink: colors.tone.amber.ink }
    : { soft: colors.accentSoft, ink: colors.accentInk }
}

// The native driver, as in Skeleton: a Reanimated loop floods the Android log
function SyncIcon({ state, color }: { state: SyncState; color: string }) {
  const { size, motion: presets } = useTheme()
  const { reduced } = useMotion()
  const [turn] = useState(() => new NativeAnimated.Value(0))
  const spinning = state === 'syncing' && !reduced
  const { spin } = presets.duration
  useEffect(() => {
    if (!spinning) return
    const loop = NativeAnimated.loop(
      NativeAnimated.timing(turn, { toValue: 1, duration: spin, easing: Easing.linear, useNativeDriver: true })
    )
    loop.start()
    return () => {
      loop.stop()
      turn.setValue(0)
    }
  }, [spinning, spin, turn])
  const rotate = turn.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] })
  const Icon = ICONS[state]
  return (
    <NativeAnimated.View collapsable={false} style={{ transform: [{ rotate }] }}>
      <Icon size={size.icon.sm} color={color} />
    </NativeAnimated.View>
  )
}

export function SyncPill({ state, waiting, onPress, testID = 'sync-pill' }: SyncPillProps) {
  const { colors, radius, space, size, motion: presets } = useTheme()
  const { reduced } = useMotion()
  const skin = useSkin(state)
  const quiet = isQuiet(state, waiting)
  const text = syncText(state, waiting)
  const [first] = useState(quiet)
  const [changed, setChanged] = useState(false)
  if (!changed && quiet !== first) setChanged(true)
  const fade = FadeIn.duration(reduced ? presets.duration.fast : presets.duration.base)
  const quietHeight = size.icon.md

  const content = (
    // Keyed by form, so the change between them cross-fades
    <Animated.View
      key={quiet ? 'quiet' : 'active'}
      collapsable={false}
      entering={changed ? fade : undefined}
      style={[
        styles.row,
        quiet
          ? { gap: space.sm, minHeight: quietHeight }
          : {
              gap: space.sm,
              minHeight: size.pill,
              paddingHorizontal: space.md,
              paddingVertical: space.xs,
              borderRadius: radius.pill,
              backgroundColor: skin.soft,
            },
      ]}
    >
      {quiet ? (
        <View
          style={{
            width: space.sm,
            height: space.sm,
            borderRadius: radius.pill,
            backgroundColor: colors.tone.green.solid,
          }}
        />
      ) : (
        <SyncIcon state={state} color={skin.ink} />
      )}
      {/* Wraps instead of truncating on narrow phones and large font sizes */}
      <Text
        variant={quiet ? 'caption' : 'label'}
        color={quiet ? 'inkSubtle' : 'ink'}
        style={[styles.text, quiet ? null : { color: skin.ink }]}
      >
        {text}
      </Text>
    </Animated.View>
  )

  if (!onPress) {
    return (
      <View testID={testID} accessible accessibilityRole="text" accessibilityLabel={text} style={styles.wrap}>
        {content}
      </View>
    )
  }
  const reach = (size.targetSm - (quiet ? quietHeight : size.pill)) / 2
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={text}
      hitSlop={reach}
      onPress={onPress}
      style={({ pressed }) => [styles.wrap, { opacity: pressed ? 0.6 : 1 }]}
    >
      {content}
    </Pressable>
  )
}

/** The icon alone, for a collapsed header. Nothing when there is nothing to send. */
export function SyncDisc({ state, waiting, onPress, testID = 'sync-disc' }: SyncPillProps) {
  const { radius, size } = useTheme()
  const skin = useSkin(state)
  if (isQuiet(state, waiting)) return null
  return (
    <Pressable
      testID={testID}
      accessibilityRole={onPress ? 'button' : 'image'}
      accessibilityLabel={syncText(state, waiting)}
      hitSlop={(size.targetSm - size.disc) / 2}
      onPress={onPress}
      style={({ pressed }) => [
        styles.disc,
        {
          width: size.disc,
          height: size.disc,
          borderRadius: radius.pill,
          backgroundColor: skin.soft,
          opacity: pressed ? 0.6 : 1,
        },
      ]}
    >
      <SyncIcon state={state} color={skin.ink} />
    </Pressable>
  )
}

const styles = StyleSheet.create({
  wrap: { alignSelf: 'flex-start', maxWidth: '100%' },
  row: { flexDirection: 'row', alignItems: 'center' },
  text: { flexShrink: 1 },
  disc: { alignItems: 'center', justifyContent: 'center' },
})
