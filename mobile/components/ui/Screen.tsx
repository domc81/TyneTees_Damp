import { useNavigation } from 'expo-router'
import { useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import {
  KeyboardAvoidingView,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native'
import Animated, { useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useTheme } from '@/theme'
import { LargeTitle } from './LargeTitle'
import { Text } from './Text'
import { ToastInsetContext } from './Toast'

export type ScreenProps = {
  title: string
  subtitle?: string
  eyebrow?: string
  /** false when the child scrolls itself (FlatList etc.) */
  scroll?: boolean
  refreshing?: boolean
  onRefresh?: () => void
  footer?: ReactNode
  headerRight?: ReactNode
  children?: ReactNode
  testID?: string
}

type Navigation = {
  setOptions: (options: object) => void
  isFocused?: () => boolean
  addListener?: (event: 'focus' | 'blur', cb: () => void) => () => void
}

// Outside a navigator (tests, previews) the hook throws; the screen still renders
function useOptionalNavigation(): Navigation | null {
  try {
    return useNavigation() as unknown as Navigation
  } catch {
    return null
  }
}

function HeaderTitle({ title, opacity }: { title: string; opacity: SharedValue<number> }) {
  const style = useAnimatedStyle(() => ({ opacity: opacity.get() }))
  return (
    <Animated.View style={style}>
      <Text variant="bodyStrong" numberOfLines={1} maxFontSizeMultiplier={1.2}>
        {title}
      </Text>
    </Animated.View>
  )
}

export function Screen(props: ScreenProps) {
  const { title, subtitle, eyebrow, scroll = true, refreshing = false, onRefresh } = props
  const { footer, headerRight, children, testID } = props
  const { colors, space, gap, size, motion } = useTheme()
  const insets = useSafeAreaInsets()
  const navigation = useOptionalNavigation()
  const registerToastInset = useContext(ToastInsetContext)
  const root = useRef<View>(null)
  const [windowY, setWindowY] = useState<number>()
  const [footerHeight, setFooterHeight] = useState(0)
  const [focused, setFocused] = useState(() => navigation?.isFocused?.() ?? true)
  const titleHeight = useRef(0)
  const collapsed = useRef(false)
  const headerOpacity = useSharedValue(0)

  useLayoutEffect(() => {
    navigation?.setOptions({
      title,
      headerTitle: () => <HeaderTitle title={title} opacity={headerOpacity} />,
      headerStyle: { backgroundColor: colors.ground },
      headerShadowVisible: false,
      headerTintColor: colors.accentInk,
      headerRight: headerRight ? () => headerRight : undefined,
    })
  }, [navigation, title, headerRight, colors, headerOpacity])

  useEffect(() => {
    const offFocus = navigation?.addListener?.('focus', () => setFocused(true))
    const offBlur = navigation?.addListener?.('blur', () => setFocused(false))
    return () => {
      offFocus?.()
      offBlur?.()
    }
  }, [navigation])

  // Keeps the undo snackbar above this screen's pinned actions
  const hasFooter = !!footer
  useEffect(() => {
    if (focused && hasFooter && footerHeight) return registerToastInset?.(footerHeight)
  }, [focused, hasFooter, footerHeight, registerToastInset])

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const next = e.nativeEvent.contentOffset.y > titleHeight.current - space.sm
    if (next === collapsed.current) return
    collapsed.current = next
    headerOpacity.set(withTiming(next ? 1 : 0, { duration: motion.duration.base }))
  }

  const column = { width: '100%', maxWidth: size.contentMax, alignSelf: 'center' } as const
  const sides = { paddingLeft: gap.gutter + insets.left, paddingRight: gap.gutter + insets.right }
  const bottom = footer ? space.xl : insets.bottom + space.xl
  const body = (
    <View style={[column, { gap: gap.group }, !scroll && styles.fill]}>
      <LargeTitle
        title={title}
        subtitle={subtitle}
        eyebrow={eyebrow}
        onLayout={(e) => {
          titleHeight.current = e.nativeEvent.layout.height
        }}
      />
      {children}
    </View>
  )

  return (
    <View
      ref={root}
      testID={testID}
      // Without a native header the view starts under the status bar; measure and compensate
      onLayout={() => root.current?.measureInWindow?.((_x, y) => setWindowY(y))}
      style={[
        styles.fill,
        {
          backgroundColor: colors.ground,
          paddingTop: windowY === undefined ? 0 : Math.max(0, insets.top - windowY),
        },
      ]}
    >
      <KeyboardAvoidingView behavior="padding" keyboardVerticalOffset={windowY ?? 0} style={styles.fill}>
        {scroll ? (
          <ScrollView
            style={styles.fill}
            contentContainerStyle={[sides, { paddingTop: space.sm, paddingBottom: bottom }]}
            keyboardShouldPersistTaps="handled"
            onScroll={onScroll}
            scrollEventThrottle={16}
            refreshControl={
              onRefresh ? (
                <RefreshControl
                  refreshing={refreshing}
                  onRefresh={onRefresh}
                  tintColor={colors.accent}
                  colors={[colors.accent]}
                  progressBackgroundColor={colors.surface}
                />
              ) : undefined
            }
          >
            {body}
          </ScrollView>
        ) : (
          <View style={[styles.fill, sides, { paddingTop: space.sm, paddingBottom: footer ? 0 : insets.bottom }]}>
            {body}
          </View>
        )}
        {footer ? (
          <View
            onLayout={(e) => setFooterHeight(e.nativeEvent.layout.height)}
            style={[
              sides,
              {
                backgroundColor: colors.ground,
                borderTopWidth: StyleSheet.hairlineWidth,
                borderTopColor: colors.separator,
                paddingTop: space.md,
                paddingBottom: Math.max(insets.bottom, space.md),
              },
            ]}
          >
            <View style={[column, { gap: gap.row }]}>{footer}</View>
          </View>
        ) : null}
      </KeyboardAvoidingView>
    </View>
  )
}

const styles = StyleSheet.create({ fill: { flex: 1 } })
