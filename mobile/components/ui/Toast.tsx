import { Check, TriangleAlert } from 'lucide-react-native'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { AccessibilityInfo, Pressable, StyleSheet, View } from 'react-native'
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler'
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { scheduleOnRN } from 'react-native-worklets'
import { useMotion, useTheme } from '@/theme'
import { haptics } from './haptics'
import { Text } from './Text'

export type ToastOptions = {
  message: string
  actionLabel?: string
  onAction?: () => void
  tone?: 'neutral' | 'success' | 'error'
}

type ToastApi = { show: (options: ToastOptions) => void; dismiss: () => void }

const ToastContext = createContext<ToastApi | null>(null)

/** Screens with a pinned footer report its height so the snackbar sits above it. */
export const ToastInsetContext = createContext<((height: number) => () => void) | null>(null)

type Host = { toast?: ToastOptions & { id: number }; top?: object; act: () => void; dismiss: () => void }
const HostContext = createContext<Host | null>(null)
const RegisterHostContext = createContext<((host: object) => () => void) | null>(null)

/** A Modal covers the provider's snackbar, so anything modal renders this as its last child. */
export function ToastHost({ footer = 0 }: { footer?: number }) {
  const host = useContext(HostContext)
  const register = useContext(RegisterHostContext)
  const [me] = useState(() => ({}))
  useEffect(() => register?.(me), [register, me])
  if (!host?.toast || host.top !== me) return null
  return <Snackbar key={host.toast.id} toast={host.toast} footer={footer} onAction={host.act} onDismiss={host.dismiss} />
}

export function useToast() {
  const api = useContext(ToastContext)
  if (!api) throw new Error('useToast needs a ToastProvider')
  return api
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ToastOptions & { id: number }>()
  const [footers, setFooters] = useState<{ height: number }[]>([])
  const [hosts, setHosts] = useState<object[]>([])
  const nextId = useRef(0)
  const acted = useRef(0)

  const dismiss = useCallback(() => setToast(undefined), [])
  const api = useMemo<ToastApi>(
    () => ({
      dismiss,
      show: (options) => {
        setToast({ ...options, id: ++nextId.current })
        AccessibilityInfo.announceForAccessibility(
          [options.message, options.actionLabel].filter(Boolean).join('. ')
        )
      },
    }),
    [dismiss]
  )
  const registerInset = useCallback((height: number) => {
    const entry = { height }
    setFooters((all) => [...all, entry])
    return () => setFooters((all) => all.filter((f) => f !== entry))
  }, [])

  const registerHost = useCallback((host: object) => {
    setHosts((all) => [...all, host])
    return () => setHosts((all) => all.filter((h) => h !== host))
  }, [])

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(dismiss, toast.actionLabel ? 6000 : 3000)
    return () => clearTimeout(timer)
  }, [toast, dismiss])

  const act = () => {
    if (!toast || acted.current === toast.id) return
    acted.current = toast.id
    haptics.commit()
    toast.onAction?.()
    dismiss()
  }

  return (
    <GestureHandlerRootView style={styles.fill}>
      <ToastContext.Provider value={api}>
        <ToastInsetContext.Provider value={registerInset}>
          <RegisterHostContext.Provider value={registerHost}>
            <HostContext.Provider value={{ toast, top: hosts[hosts.length - 1], act, dismiss }}>
              {children}
            </HostContext.Provider>
          </RegisterHostContext.Provider>
          {toast && !hosts.length ? (
            <Snackbar
              key={toast.id}
              toast={toast}
              footer={footers[footers.length - 1]?.height ?? 0}
              onAction={act}
              onDismiss={dismiss}
            />
          ) : null}
        </ToastInsetContext.Provider>
      </ToastContext.Provider>
    </GestureHandlerRootView>
  )
}

type SnackbarProps = { toast: ToastOptions; footer: number; onAction: () => void; onDismiss: () => void }

function Snackbar({ toast, footer, onAction, onDismiss }: SnackbarProps) {
  const { colors, radius, space, size, elevation, gap } = useTheme()
  const motion = useMotion()
  const insets = useSafeAreaInsets()
  const swipe = Gesture.Pan().onEnd((e) => {
    if (e.translationY > 24 || Math.abs(e.translationX) > 60) scheduleOnRN(onDismiss)
  })
  const Icon = { neutral: null, success: Check, error: TriangleAlert }[toast.tone ?? 'neutral']
  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.dock,
        {
          bottom: footer ? footer + space.md : insets.bottom + space.md,
          left: insets.left + gap.gutter,
          right: insets.right + gap.gutter,
        },
      ]}
    >
      <GestureDetector gesture={swipe}>
        <Animated.View
          testID="toast"
          entering={
            motion.reduced
              ? undefined
              : FadeInDown.duration(motion.duration.base).withInitialValues({ transform: [{ translateY: space.lg }] })
          }
          exiting={motion.reduced ? undefined : FadeOutDown.duration(motion.duration.fast)}
          style={[
            styles.bar,
            {
              maxWidth: size.contentMax,
              minHeight: size.toast,
              gap: space.md,
              paddingLeft: space.lg,
              paddingRight: toast.actionLabel ? space.sm : space.lg,
              paddingVertical: space.xs,
              borderRadius: radius.lg,
              backgroundColor: colors.toast.bg,
              ...elevation.floating,
            },
          ]}
        >
          {Icon ? (
            <Icon size={size.icon.md} color={toast.tone === 'error' ? colors.toast.alert : colors.toast.action} />
          ) : null}
          <Text variant="label" style={[styles.message, { color: colors.toast.text }]}>
            {toast.message}
          </Text>
          {toast.actionLabel ? (
            <Pressable
              testID="toast-action"
              accessibilityRole="button"
              accessibilityLabel={toast.actionLabel}
              onPress={onAction}
              style={({ pressed }) => [
                styles.action,
                {
                  minHeight: size.targetSm,
                  minWidth: size.targetSm,
                  paddingHorizontal: space.md,
                  opacity: pressed ? 0.6 : 1,
                },
              ]}
            >
              <Text variant="button" style={{ color: colors.toast.action }}>
                {toast.actionLabel}
              </Text>
            </Pressable>
          ) : null}
        </Animated.View>
      </GestureDetector>
    </View>
  )
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  dock: { position: 'absolute', alignItems: 'center' },
  bar: { width: '100%', flexDirection: 'row', alignItems: 'center' },
  message: { flex: 1 },
  action: { alignItems: 'center', justifyContent: 'center' },
})
