// The action bar grown upwards: listening, working it out, or why nothing has come yet.
import { Clock, MicOff, Sparkles, TriangleAlert, X, type LucideIcon } from 'lucide-react-native'
import { useEffect, type ReactNode } from 'react'
import { Alert, Linking, StyleSheet, View, useWindowDimensions } from 'react-native'
import Animated, { FadeIn, FadeInDown, useAnimatedStyle, useSharedValue } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Button, IconButton, Numeral, Text } from '@/components/ui'
import { useMotion, useTheme } from '@/theme'
import { LevelMeter } from './LevelMeter'
import { useTalkScreen } from './Talk'

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`

const DIM = 0.5

export function TalkTray() {
  const talk = useTalkScreen()
  const { phase, blocked, closed, guard, dismissTray } = talk
  const { space } = useTheme()

  if (phase === 'recording') return <Listening />

  if (blocked) {
    return (
      <Surface>
        <Message icon={MicOff} text="The app needs the microphone to hear you." alert onClose={dismissTray} />
        {blocked === 'blocked' ? (
          <Button label="Open settings" variant="outline" size={48} onPress={() => void Linking.openSettings()} />
        ) : null}
      </Surface>
    )
  }
  if (phase === 'idle' || closed === phase) return null

  if (phase === 'thinking') {
    return (
      <Surface testID="talk-thinking">
        <Message
          icon={Sparkles}
          title="Working out what you said"
          text="You can carry on. Suggestions appear here."
          onClose={dismissTray}
        />
      </Surface>
    )
  }
  if (phase === 'waiting') {
    return (
      <Surface testID="talk-waiting">
        <Message icon={Clock} text="Saved. Suggestions will appear when there is signal." onClose={dismissTray} />
      </Surface>
    )
  }

  const failed = phase === 'failed'
  // A recording that may hold something is only thrown away on a second yes
  const remove = () =>
    failed
      ? Alert.alert('Remove this recording?', 'What you said in it will be lost.', [
          { text: 'Keep it', style: 'cancel' },
          { text: 'Remove', style: 'destructive', onPress: () => guard(talk.discard()) },
        ])
      : guard(talk.discard())
  return (
    <Surface testID={`talk-${phase}`}>
      <Message
        icon={failed ? TriangleAlert : MicOff}
        warn={failed}
        text={failed ? 'That recording could not be sent. It is still on this phone.' : 'Nothing was heard.'}
        alert
        onClose={dismissTray}
      />
      <View style={[styles.row, { gap: space.sm }]}>
        <Button label="Try again" variant="outline" size={48} onPress={() => guard(talk.retry())} style={styles.grow} />
        <Button label="Remove" variant="quiet" size={48} onPress={remove} style={styles.grow} />
      </View>
    </Surface>
  )
}

function Listening() {
  const { seconds, level, held, finish, cancel } = useTalkScreen()
  const { space, size } = useTheme()
  return (
    <Surface testID="talk-listening" dim minHeight={size.meter.tray}>
      <LevelMeter level={level} />
      <View style={[styles.centre, { gap: space.xs }]}>
        <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Numeral value={clock(seconds)} roll={false} />
        </View>
        <Text variant="bodyStrong" accessibilityLiveRegion="polite" style={styles.text}>
          {held ? 'Listening… let go to finish' : 'Listening… tap to finish'}
        </Text>
        <Text variant="caption" color="inkMuted" style={styles.text}>
          Say readings, what you see and what you would do
        </Text>
      </View>
      {held ? null : (
        <View style={[styles.row, { gap: space.sm }]}>
          <Button label="Cancel" variant="quiet" size={48} onPress={cancel} testID="talk-cancel" style={styles.grow} />
          <Button label="Finish" variant="outline" size={48} onPress={finish} testID="talk-finish" style={styles.grow} />
        </View>
      )}
    </Surface>
  )
}

function Surface({
  children,
  dim,
  minHeight,
  testID,
}: {
  children: ReactNode
  dim?: boolean
  minHeight?: number
  testID?: string
}) {
  const { colors, radius, space, gap } = useTheme()
  const motion = useMotion()
  const insets = useSafeAreaInsets()
  return (
    <Animated.View
      testID={testID}
      entering={
        motion.reduced
          ? FadeIn.duration(motion.duration.fast)
          : FadeInDown.duration(motion.duration.base).withInitialValues({ transform: [{ translateY: space.xxl }] })
      }
      style={{
        // Out to the edges of the action bar, over its top padding
        marginTop: -space.md,
        marginLeft: -(gap.gutter + insets.left),
        marginRight: -(gap.gutter + insets.right),
        paddingLeft: gap.gutter + insets.left,
        paddingRight: gap.gutter + insets.right,
        paddingVertical: space.lg,
        gap: space.md,
        minHeight,
        justifyContent: 'center',
        borderTopLeftRadius: radius.hero,
        borderTopRightRadius: radius.hero,
        backgroundColor: colors.surface3,
      }}
    >
      {dim ? <Dim /> : null}
      {children}
    </Animated.View>
  )
}

/** The page behind steps back a little while the microphone is on. */
function Dim() {
  const { colors } = useTheme()
  const motion = useMotion()
  const { height } = useWindowDimensions()
  const opacity = useSharedValue(0)
  useEffect(() => {
    opacity.set(motion.fade(DIM, motion.duration.base))
  }, [motion, opacity])
  const style = useAnimatedStyle(() => ({ opacity: opacity.get() }))
  return (
    <Animated.View
      collapsable={false}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.dim, { height, backgroundColor: colors.backdrop }, style]}
    />
  )
}

function Message({
  icon: Icon,
  title,
  text,
  alert,
  warn,
  onClose,
}: {
  icon: LucideIcon
  title?: string
  text: string
  alert?: boolean
  warn?: boolean
  onClose: () => void
}) {
  const { colors, radius, space, size } = useTheme()
  return (
    <View style={[styles.row, { gap: space.md }]}>
      <View
        style={[
          styles.centre,
          {
            width: size.tile,
            height: size.tile,
            borderRadius: radius.tile,
            backgroundColor: warn ? colors.tone.amber.soft : colors.accentSoft,
          },
        ]}
      >
        <Icon size={size.icon.md} color={warn ? colors.tone.amber.solid : colors.accentInk} />
      </View>
      <View style={styles.grow} accessibilityLiveRegion="polite" accessibilityRole={alert ? 'alert' : undefined}>
        {title ? <Text variant="bodyStrong">{title}</Text> : null}
        <Text variant="label" color={title ? 'inkMuted' : 'ink'}>
          {text}
        </Text>
      </View>
      <IconButton icon={X} label="Close" onPress={onClose} testID="talk-close" />
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  centre: { alignItems: 'center', justifyContent: 'center' },
  grow: { flex: 1 },
  text: { textAlign: 'center' },
  // Far past both sides, so a wide window is covered too
  dim: { position: 'absolute', bottom: '100%', left: -1000, right: -1000 },
})
