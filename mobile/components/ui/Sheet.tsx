import { useEffect, useState, type ReactNode } from 'react'
import { KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native'
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler'
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { scheduleOnRN } from 'react-native-worklets'
import { useMotion, useTheme } from '@/theme'
import { Text } from './Text'
import { ToastHost } from './Toast'

export type SheetProps = {
  visible: boolean
  /** Drag down, backdrop or Android back. The parent must then set visible=false. */
  onClose: () => void
  title: string
  /** `label` for a field label above a value, kept as written so units stay lower case */
  titleVariant?: 'title' | 'label'
  /** Beside the title: a mini plan or a pill */
  titleRight?: ReactNode
  children: ReactNode
  /** Pinned under the scrolling content */
  footer?: ReactNode
  testID?: string
}

export function Sheet(props: SheetProps) {
  const { visible, onClose, title, titleVariant = 'title', titleRight, children, footer, testID } = props
  const { colors, radius, space, size, elevation, motion: presets } = useTheme()
  const motion = useMotion()
  const insets = useSafeAreaInsets()
  const { height } = useWindowDimensions()
  const [mounted, setMounted] = useState(visible)
  const [footerHeight, setFooterHeight] = useState(0)
  const y = useSharedValue(height)
  if (visible && !mounted) setMounted(true)

  useEffect(() => {
    if (visible) {
      y.set(motion.spring('gentle')(0))
      return
    }
    y.set(
      motion.timing(motion.duration.base)(height, (done) => {
        'worklet'
        if (done) scheduleOnRN(setMounted, false)
      })
    )
  }, [visible, height, motion, y])

  // The gesture runs on the UI thread, so it cannot call the helper
  const { reduced } = motion
  const { gentle } = presets.spring
  const drag = Gesture.Pan()
    .onUpdate((e) => {
      y.set(Math.max(0, e.translationY))
    })
    .onEnd((e) => {
      if (e.translationY > 120 || e.velocityY > 800) scheduleOnRN(onClose)
      else y.set(reduced ? 0 : withSpring(0, gentle))
    })

  const slide = useAnimatedStyle(() => ({ transform: [{ translateY: y.get() }] }))
  const fade = useAnimatedStyle(() => ({ opacity: Math.max(0, 1 - y.get() / height) }))

  if (!mounted) return null
  return (
    <Modal
      visible
      transparent
      animationType="none"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
      supportedOrientations={['portrait', 'landscape']}
    >
      <GestureHandlerRootView style={styles.fill}>
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: colors.backdrop }, fade]}>
          <Pressable
            style={styles.fill}
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="Close"
            testID={testID && `${testID}-backdrop`}
          />
        </Animated.View>
        <KeyboardAvoidingView
          behavior="padding"
          pointerEvents="box-none"
          style={[styles.bottom, { paddingTop: insets.top }]}
        >
          <Animated.View
            testID={testID}
            accessibilityViewIsModal
            onAccessibilityEscape={onClose}
            style={[
              styles.sheet,
              {
                maxWidth: size.contentMax,
                maxHeight: height * 0.9,
                backgroundColor: colors.surface3,
                borderTopLeftRadius: radius.sheet,
                borderTopRightRadius: radius.sheet,
                paddingLeft: insets.left,
                paddingRight: insets.right,
                ...elevation.overlay,
              },
              slide,
            ]}
          >
            <GestureDetector gesture={drag}>
              <View style={{ paddingTop: space.sm, paddingHorizontal: space.xl, paddingBottom: space.md, gap: space.md }}>
                <View
                  style={[
                    styles.handle,
                    { ...size.handle, borderRadius: radius.pill, backgroundColor: colors.faint },
                  ]}
                />
                <View style={[styles.titleRow, { gap: space.md }]}>
                  <Text
                    variant={titleVariant}
                    color={titleVariant === 'title' ? 'ink' : 'inkMuted'}
                    accessibilityRole="header"
                    style={styles.title}
                  >
                    {title}
                  </Text>
                  {titleRight}
                </View>
              </View>
            </GestureDetector>
            <ScrollView
              style={styles.shrink}
              keyboardShouldPersistTaps="handled"
              bounces={false}
              contentContainerStyle={{
                paddingHorizontal: space.xl,
                paddingBottom: footer ? space.md : insets.bottom + space.xxl,
                gap: space.md,
              }}
            >
              {children}
            </ScrollView>
            {footer ? (
              <View
                onLayout={(e) => setFooterHeight(e.nativeEvent.layout.height)}
                style={{
                  paddingHorizontal: space.xl,
                  paddingTop: space.sm,
                  paddingBottom: Math.max(insets.bottom, space.lg),
                  gap: space.sm,
                }}
              >
                {footer}
              </View>
            ) : null}
          </Animated.View>
        </KeyboardAvoidingView>
        {visible ? <ToastHost footer={footer ? footerHeight : 0} /> : null}
      </GestureHandlerRootView>
    </Modal>
  )
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  shrink: { flexShrink: 1, flexGrow: 0 },
  bottom: { flex: 1, justifyContent: 'flex-end' },
  sheet: { width: '100%', alignSelf: 'center', flexShrink: 1 },
  handle: { alignSelf: 'center' },
  titleRow: { flexDirection: 'row', alignItems: 'center' },
  title: { flex: 1 },
})
