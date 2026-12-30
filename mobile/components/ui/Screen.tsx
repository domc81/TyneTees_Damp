import { useNavigation } from 'expo-router'
import {
  Children,
  Fragment,
  isValidElement,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type Ref,
} from 'react'
import {
  KeyboardAvoidingView,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native'
import Animated, { useAnimatedStyle, useSharedValue, type SharedValue } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { alpha, useMotion, useTheme } from '@/theme'
import { GradientFill } from './GradientFill'
import { LargeTitle } from './LargeTitle'
import { Rise } from './Rise'
import { StepDashes, type StepDashesProps } from './StepDashes'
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
  /** A button beside the footer's first (primary) block. It stays mounted while the footer changes. */
  footerLeading?: ReactNode
  /** Grows the action bar upwards into a tray, above the buttons */
  footerTop?: ReactNode
  headerRight?: ReactNode
  /** Stage dashes under the title */
  steps?: Omit<StepDashesProps, 'testID'>
  /** Directly under the title block, e.g. sync status */
  status?: ReactNode
  /** Compact form, shown in the header once the title has scrolled away */
  headerStatus?: ReactNode
  /** Drawn in place of the large title; `title` still names the collapsed header */
  titleContent?: ReactNode
  scrollRef?: Ref<ScrollView>
  children?: ReactNode
  testID?: string
}

type Navigation = {
  setOptions: (options: object) => void
  isFocused?: () => boolean
  addListener?: (event: 'focus' | 'blur', cb: () => void) => () => void
}

// Outside a navigator (tests, previews) the hook throws; the screen still renders
export function useOptionalNavigation(): Navigation | null {
  try {
    return useNavigation() as unknown as Navigation
  } catch {
    return null
  }
}

/** Content dissolves into the ground above the action bar. */
function Fade({ height }: { height: number }) {
  const { colors } = useTheme()
  return (
    <View pointerEvents="none" style={[styles.fade, { top: -height, height }]}>
      <GradientFill
        to="bottom"
        stops={[
          { offset: 0, color: colors.ground, opacity: 0 },
          { offset: 1, color: colors.ground },
        ]}
      />
    </View>
  )
}

type Block = { key: string; node: ReactNode }

// A fragment's children are separate blocks, so they keep the gap between them
function blocks(children: ReactNode, prefix = ''): Block[] {
  return Children.toArray(children).flatMap((node, i) => {
    const key = prefix + ((isValidElement(node) && node.key) || i)
    return isValidElement<{ children?: ReactNode }>(node) && node.type === Fragment
      ? blocks(node.props.children, `${key}/`)
      : [{ key, node }]
  })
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
  const { footer, footerLeading, footerTop, headerRight, children, testID, steps, status, headerStatus, titleContent, scrollRef } = props
  const { colors, radius, space, gap, size, elevation } = useTheme()
  const motion = useMotion()
  const insets = useSafeAreaInsets()
  const navigation = useOptionalNavigation()
  const registerToastInset = useContext(ToastInsetContext)
  const root = useRef<View>(null)
  const [windowY, setWindowY] = useState<number>()
  const [footerHeight, setFooterHeight] = useState(0)
  const [focused, setFocused] = useState(() => navigation?.isFocused?.() ?? true)
  const titleHeight = useRef(0)
  const collapsed = useRef(false)
  const [isCollapsed, setCollapsed] = useState(false)
  const headerOpacity = useSharedValue(0)

  const compact = isCollapsed ? headerStatus : undefined
  useLayoutEffect(() => {
    navigation?.setOptions({
      title,
      headerTitle: () => <HeaderTitle title={title} opacity={headerOpacity} />,
      headerStyle: { backgroundColor: alpha(colors.ground, 0.96) },
      headerShadowVisible: false,
      headerTintColor: colors.accentInk,
      headerRight:
        headerRight || compact
          ? () => (
              <View style={[styles.headerRight, { gap: space.md }]}>
                {compact}
                {headerRight}
              </View>
            )
          : undefined,
    })
  }, [navigation, title, headerRight, compact, colors, space, headerOpacity])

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
    setCollapsed(next)
    headerOpacity.set(motion.fade(next ? 1 : 0, motion.duration.base))
  }

  const hairline = useAnimatedStyle(() => ({ opacity: headerOpacity.get() }))

  // The first block shares its row with the leading button, the rest stay beneath
  const [first, ...rest] = footerLeading ? blocks(footer) : []

  const column = { width: '100%', maxWidth: size.contentMax, alignSelf: 'center' } as const
  const sides = { paddingLeft: gap.gutter + insets.left, paddingRight: gap.gutter + insets.right }
  const bottom = footer ? space.xxl : insets.bottom + space.xxl
  const body = (
    <View style={[column, { gap: gap.group }, !scroll && styles.fill]}>
      {/* The extra margin makes 24 between the title block and the first block */}
      <View
        collapsable={false}
        style={{ gap: space.md, marginBottom: space.sm }}
        onLayout={(e) => {
          titleHeight.current = e.nativeEvent.layout.height
        }}
      >
        {titleContent ?? <LargeTitle title={title} subtitle={subtitle} eyebrow={eyebrow} />}
        {steps ? <StepDashes {...steps} /> : null}
        {status}
      </View>
      {/* A list that scrolls itself needs to stay a direct child to fill the space */}
      {scroll
        ? blocks(children).map(({ key, node }, i) => (
            <Rise key={key} index={i} collapseGap={gap.group}>
              {node}
            </Rise>
          ))
        : children}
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
        <Animated.View
          collapsable={false}
          pointerEvents="none"
          style={[{ height: size.hairline, backgroundColor: colors.separator }, hairline]}
        />
        {scroll ? (
          <ScrollView
            ref={scrollRef}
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
              elevation.bar,
              {
                backgroundColor: footerTop ? colors.surface3 : colors.barFill,
                borderTopLeftRadius: footerTop ? radius.hero : 0,
                borderTopRightRadius: footerTop ? radius.hero : 0,
                paddingTop: space.md,
                paddingBottom: Math.max(insets.bottom, space.md),
              },
            ]}
          >
            {footerTop ? null : <Fade height={space.xxl} />}
            <View style={[column, { gap: gap.row }]}>
              {footerLeading ? (
                <>
                  <View key="top">{footerTop}</View>
                  <View key="row" style={[styles.footerRow, { gap: space.md }]}>
                    {footerLeading}
                    <View style={styles.fill}>{first?.node}</View>
                  </View>
                  {rest.map(({ key, node }) => (
                    <Fragment key={key}>{node}</Fragment>
                  ))}
                </>
              ) : (
                footer
              )}
            </View>
          </View>
        ) : null}
      </KeyboardAvoidingView>
    </View>
  )
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  fade: { position: 'absolute', left: 0, right: 0 },
  headerRight: { flexDirection: 'row', alignItems: 'center' },
  footerRow: { flexDirection: 'row', alignItems: 'center' },
})
