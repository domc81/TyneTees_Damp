// Photograph the display, check the figure, then use it. Nothing is written from here
// until the surveyor says the figure is right.
import type { CameraView } from 'expo-camera'
import { StatusBar } from 'expo-status-bar'
import { Flashlight, FlashlightOff, TriangleAlert, X } from 'lucide-react-native'
import { useEffect, useRef, useState } from 'react'
import {
  ActivityIndicator,
  Image,
  Linking,
  Modal,
  ScrollView,
  StyleSheet,
  View,
  type ViewStyle,
} from 'react-native'
import Animated, { FadeIn, FadeInDown, useAnimatedStyle, useSharedValue } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Svg, { Path } from 'react-native-svg'
import { formatNumber } from '@/components/capture/format'
import { Button } from '@/components/ui/Button'
import { haptics } from '@/components/ui/haptics'
import { IconButton } from '@/components/ui/IconButton'
import { Numeral } from '@/components/ui/Numeral'
import { PressableScale } from '@/components/ui/PressableScale'
import { Text } from '@/components/ui/Text'
import { useAssistant } from '@/lib/talk'
import { useMotion, useTheme } from '@/theme'
import { frameIn, type Rect, type Size } from './crop'
import { cropPhoto } from './cropPhoto'

type Outcome =
  | { kind: 'value'; value: number; certain: boolean }
  | { kind: 'none' | 'offline' | 'unavailable' }

export type MeterCameraProps = {
  surveyId: string
  unit: string
  /** The surveyor has said the figure is right */
  onUse: (value: number) => void
  /** Back to the number pad, filled in with the figure if there is one */
  onType: (value?: number) => void
  onClose: () => void
}

const MESSAGE = {
  none: 'No number could be read',
  offline: 'No signal. Type it instead.',
  unavailable: 'Could not read it just now.',
}

export function MeterCamera(props: MeterCameraProps) {
  const { colors } = useTheme()
  return (
    <Modal
      visible
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={props.onClose}
      supportedOrientations={['portrait', 'landscape']}
    >
      <StatusBar style="light" />
      <View testID="meter" style={[styles.fill, { backgroundColor: colors.camera }]}>
        <Finder {...props} />
      </View>
    </Modal>
  )
}

function Finder({ surveyId, unit, onUse, onType, onClose }: MeterCameraProps) {
  // Loaded on first use: screens must not start the camera module
  const [camera] = useState(
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    () => require('expo-camera') as typeof import('expo-camera')
  )
  const [permission, request] = camera.useCameraPermissions()
  const { readMeter } = useAssistant(surveyId)
  const { colors, radius, space, size, gap } = useTheme()
  const insets = useSafeAreaInsets()
  const [view, setView] = useState<Size>({ width: 0, height: 0 })
  const [torch, setTorch] = useState(false)
  const [busy, setBusy] = useState(false)
  const [shot, setShot] = useState<string>()
  const [outcome, setOutcome] = useState<Outcome>()
  const lens = useRef<CameraView>(null)
  const run = useRef(0)
  const asked = useRef(false)
  const frame = frameIn(view, size.viewfinder, gap.gutter)
  const landscape = view.width > view.height
  const granted = !!permission?.granted

  useEffect(() => {
    if (!permission || permission.granted || !permission.canAskAgain || asked.current) return
    asked.current = true
    void request()
  }, [permission, request])
  // A reading that arrives after closing is dropped
  useEffect(
    () => () => {
      run.current++
    },
    []
  )

  const take = async () => {
    if (busy || !lens.current) return
    const mine = ++run.current
    haptics.commit()
    setBusy(true)
    let next: Outcome = { kind: 'unavailable' }
    try {
      const photo = await lens.current.takePictureAsync({ quality: 1 })
      if (mine !== run.current) return
      setShot(photo.uri)
      const read = await readMeter(await cropPhoto(photo.uri, view, frame))
      if (!read.ok) next = { kind: read.reason }
      else if (read.value === null) next = { kind: 'none' }
      else next = { kind: 'value', value: read.value, certain: read.confidence === 'high' }
    } catch {
      // Falls through to "could not read it"
    }
    if (mine !== run.current) return
    setBusy(false)
    setOutcome(next)
  }

  const again = () => {
    run.current++
    setShot(undefined)
    setOutcome(undefined)
    setBusy(false)
  }

  const typeInstead = (
    <ScrimPill testID="meter-type" label="Type it instead" onPress={() => onType()} />
  )

  return (
    <View
      style={styles.fill}
      onLayout={(e) => {
        const { width, height } = e.nativeEvent.layout
        setView({ width, height })
      }}
    >
      {granted ? (
        <>
          {shot ? (
            <Image testID="meter-frozen" source={{ uri: shot }} style={StyleSheet.absoluteFill} resizeMode="cover" />
          ) : (
            <camera.CameraView ref={lens} style={StyleSheet.absoluteFill} facing="back" enableTorch={torch} />
          )}
          <Viewfinder view={view} frame={frame} closed={!!shot} />
          {outcome ? null : (
            <View
              pointerEvents="none"
              style={[styles.under, { top: frame.y + frame.height + space.lg, paddingHorizontal: gap.gutter }]}
            >
              <View
                accessibilityLiveRegion="polite"
                style={[
                  styles.pill,
                  {
                    gap: space.sm,
                    paddingHorizontal: space.lg,
                    paddingVertical: space.sm,
                    borderRadius: radius.pill,
                    backgroundColor: colors.scrim,
                  },
                ]}
              >
                {busy ? <ActivityIndicator color={colors.scrimInk} /> : null}
                <Text variant="label" style={[styles.text, { color: colors.scrimInk }]}>
                  {busy ? 'Reading the display…' : 'Fill the frame with the display'}
                </Text>
              </View>
            </View>
          )}
        </>
      ) : (
        <View style={[styles.denied, { padding: gap.gutter }]}>
          {permission ? (
            <View
              style={{ gap: space.md, padding: space.xl, borderRadius: radius.hero, backgroundColor: colors.surface }}
            >
              <Text variant="heading">The app needs the camera to read the display.</Text>
              {permission.canAskAgain ? (
                <Button label="Allow camera" onPress={() => void request()} />
              ) : (
                <Button label="Open settings" variant="outline" onPress={() => void Linking.openSettings()} />
              )}
              <Button
                label="Type it instead"
                variant={permission.canAskAgain ? 'quiet' : 'primary'}
                onPress={() => onType()}
                testID="meter-type"
              />
            </View>
          ) : null}
        </View>
      )}

      <View
        pointerEvents="box-none"
        style={[
          styles.top,
          { top: insets.top + space.md, left: insets.left + gap.gutter, right: insets.right + gap.gutter },
        ]}
      >
        <IconButton icon={X} label="Close camera" variant="scrim" onPress={onClose} testID="meter-close" />
        {granted && !shot ? (
          <IconButton
            icon={torch ? Flashlight : FlashlightOff}
            label={torch ? 'Turn the torch off' : 'Turn the torch on'}
            variant="scrim"
            onPress={() => setTorch(!torch)}
            testID="meter-torch"
          />
        ) : null}
      </View>

      {outcome ? (
        <Result
          outcome={outcome}
          unit={unit}
          onUse={onUse}
          onType={onType}
          onAgain={again}
        />
      ) : granted ? (
        <View
          pointerEvents="box-none"
          style={[
            landscape
              ? [styles.side, { right: insets.right + gap.gutter }]
              : [styles.foot, { bottom: insets.bottom + space.lg }],
            { gap: space.md },
          ]}
        >
          <PressableScale
            testID="meter-shutter"
            accessibilityRole="button"
            accessibilityLabel="Take the photograph"
            accessibilityState={{ disabled: busy, busy }}
            disabled={busy}
            onPress={take}
            style={[
              styles.centre,
              {
                width: size.shutter.size,
                height: size.shutter.size,
                borderRadius: radius.pill,
                borderWidth: size.shutter.ring,
                borderColor: colors.scrimInk,
              },
            ]}
          >
            <View
              style={{
                width: size.shutter.disc,
                height: size.shutter.disc,
                borderRadius: radius.pill,
                backgroundColor: colors.scrimInk,
                opacity: busy ? 0.4 : 1,
              }}
            />
          </PressableScale>
          {typeInstead}
        </View>
      ) : null}
    </View>
  )
}

function ScrimPill({ label, onPress, testID }: { label: string; onPress: () => void; testID: string }) {
  const { colors, radius, space, size } = useTheme()
  return (
    <PressableScale
      testID={testID}
      accessibilityRole="button"
      haptic="tap"
      onPress={onPress}
      style={[
        styles.centre,
        {
          minHeight: size.targetSm,
          paddingHorizontal: space.xl,
          borderRadius: radius.pill,
          backgroundColor: colors.scrim,
        },
      ]}
    >
      <Text variant="button" style={{ color: colors.scrimInk }}>
        {label}
      </Text>
    </PressableScale>
  )
}

const roundedRect = ({ x, y, width, height }: Rect, r: number) =>
  `M${x + r} ${y}H${x + width - r}A${r} ${r} 0 0 1 ${x + width} ${y + r}V${y + height - r}` +
  `A${r} ${r} 0 0 1 ${x + width - r} ${y + height}H${x + r}A${r} ${r} 0 0 1 ${x} ${y + height - r}` +
  `V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`

/** Dims everything outside the frame and brackets its corners; they close in once the photograph is taken. */
function Viewfinder({ view, frame, closed }: { view: Size; frame: Rect; closed: boolean }) {
  const { colors, size } = useTheme()
  const motion = useMotion()
  const { radius: r, closeIn } = size.viewfinder
  const progress = useSharedValue(0)
  useEffect(() => {
    progress.set(motion.spring('snappy')(closed ? 1 : 0))
  }, [closed, motion, progress])
  if (!frame.width) return null
  return (
    <View
      pointerEvents="none"
      style={StyleSheet.absoluteFill}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Svg width={view.width} height={view.height}>
        <Path
          d={`M0 0H${view.width}V${view.height}H0Z${roundedRect(frame, r)}`}
          fillRule="evenodd"
          fill={colors.viewfinderShade}
        />
      </Svg>
      <View style={{ position: 'absolute', left: frame.x, top: frame.y, width: frame.width, height: frame.height }}>
        {([-1, 1] as const).flatMap((v) =>
          ([-1, 1] as const).map((h) => <Bracket key={`${v}${h}`} v={v} h={h} by={closeIn} progress={progress} />)
        )}
      </View>
    </View>
  )
}

/** `v` and `h` name the corner: -1 is top or left. */
function Bracket({ v, h, by, progress }: { v: -1 | 1; h: -1 | 1; by: number; progress: { get(): number } }) {
  const { colors, size } = useTheme()
  const { bracket, stroke, radius: r } = size.viewfinder
  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: -h * by * progress.get() }, { translateY: -v * by * progress.get() }],
  }))
  const top = v < 0
  const left = h < 0
  const corner: ViewStyle = {
    top: top ? 0 : undefined,
    bottom: top ? undefined : 0,
    left: left ? 0 : undefined,
    right: left ? undefined : 0,
    borderTopWidth: top ? stroke : 0,
    borderBottomWidth: top ? 0 : stroke,
    borderLeftWidth: left ? stroke : 0,
    borderRightWidth: left ? 0 : stroke,
    borderTopLeftRadius: top && left ? r : 0,
    borderTopRightRadius: top && !left ? r : 0,
    borderBottomLeftRadius: !top && left ? r : 0,
    borderBottomRightRadius: !top && !left ? r : 0,
  }
  return (
    <Animated.View
      style={[{ position: 'absolute', width: bracket, height: bracket, borderColor: colors.scrimInk }, corner, style]}
    />
  )
}

function Result({
  outcome,
  unit,
  onUse,
  onType,
  onAgain,
}: {
  outcome: Outcome
  unit: string
  onUse: (value: number) => void
  onType: (value?: number) => void
  onAgain: () => void
}) {
  const { colors, radius, space, size, gap, elevation } = useTheme()
  const motion = useMotion()
  const insets = useSafeAreaInsets()
  return (
    <Animated.View
      testID="meter-result"
      entering={
        motion.reduced
          ? FadeIn.duration(motion.duration.fast)
          : FadeInDown.duration(motion.duration.enter).withInitialValues({ transform: [{ translateY: space.huge }] })
      }
      style={[
        styles.result,
        {
          left: insets.left + gap.gutter,
          right: insets.right + gap.gutter,
          bottom: insets.bottom + space.lg,
          maxWidth: size.contentMax,
          borderRadius: radius.hero,
          backgroundColor: colors.surface,
          ...elevation.floating,
        },
      ]}
    >
      <ScrollView bounces={false} contentContainerStyle={{ padding: space.xl, gap: space.md }}>
        {outcome.kind === 'value' ? (
          <>
            <View accessibilityLiveRegion="polite" style={[styles.centre, { gap: space.xs }]}>
              <Numeral size="hero" value={formatNumber(outcome.value)} unit={unit} />
              <Text variant="heading" style={styles.text}>
                Is this right?
              </Text>
            </View>
            {/* The reader can be sure and still be wrong, so the check is always asked for */}
            <View style={[styles.row, { gap: space.sm }]}>
              {outcome.certain ? null : <TriangleAlert size={size.icon.md} color={colors.tone.amber.solid} />}
              <Text variant="label" color={outcome.certain ? 'inkMuted' : 'amber'} style={styles.shrink}>
                {outcome.certain ? 'Check it against the display.' : 'Not certain. Check it against the display.'}
              </Text>
            </View>
            <Button
              label={`Yes, use ${formatNumber(outcome.value)}${unit}`}
              onPress={() => onUse(outcome.value)}
              testID="meter-use"
            />
            <Button label="Change it" variant="outline" onPress={() => onType(outcome.value)} testID="meter-change" />
          </>
        ) : (
          <>
            <Text variant="heading" accessibilityRole="alert" style={styles.text}>
              {MESSAGE[outcome.kind]}
            </Text>
            {outcome.kind === 'offline' ? (
              <Button label="Type it instead" onPress={() => onType()} testID="meter-type" />
            ) : (
              <>
                <Button label="Try again" onPress={onAgain} testID="meter-again" />
                <Button label="Type it instead" variant="outline" onPress={() => onType()} testID="meter-type" />
              </>
            )}
          </>
        )}
      </ScrollView>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  centre: { alignItems: 'center', justifyContent: 'center' },
  text: { textAlign: 'center' },
  shrink: { flexShrink: 1 },
  top: { position: 'absolute', flexDirection: 'row', justifyContent: 'space-between' },
  under: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  pill: { flexDirection: 'row', alignItems: 'center' },
  denied: { flex: 1, justifyContent: 'center' },
  foot: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  side: { position: 'absolute', top: 0, bottom: 0, justifyContent: 'center', alignItems: 'center' },
  result: { position: 'absolute', alignSelf: 'center', maxHeight: '70%' },
})
