import { router } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { OctagonAlert, X } from 'lucide-react-native'
import { useRef, useState } from 'react'
import { KeyboardAvoidingView, ScrollView, StyleSheet, TextInput, View, useWindowDimensions } from 'react-native'
import Animated, {
  FadeIn,
  FadeInDown,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
} from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { TextField } from '@/components/TextField'
import { useKeyboardHeight } from '@/components/useKeyboardHeight'
import { BridgeDraw, Button, haptics, HeroFill, IconButton, Sheet, Text } from '@/components/ui'
import { useSession } from '@/lib/app'
import type { SignInError } from '@/lib/session'
import { useMotion, useTheme } from '@/theme'

const ERRORS: Record<SignInError, string> = {
  invalid_credentials: 'That email and password do not match. Check both and try again.',
  offline: 'You need a connection the first time you sign in. Check your signal and try again.',
  password_change_required: 'Set your new password at ttdp.dc81.io first, then sign in here.',
  not_allowed: 'This account cannot use the survey app. Ask the office to check your access.',
  server: 'The office system did not respond properly. Try again in a minute.',
}

// Share of the screen the navy takes before the keyboard opens
const HERO = 0.44

export default function SignIn() {
  const { status, profile, signIn } = useSession()
  const { colors, space, size, radius, gap, elevation } = useTheme()
  const motion = useMotion()
  const insets = useSafeAreaInsets()
  const { height } = useWindowDimensions()
  const compact = useKeyboardHeight() > 0
  // On a small phone only the form fits above the keyboard
  const tight = compact && height < 760
  const reauth = status === 'expired'

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [otherUnsent, setOtherUnsent] = useState<number | null>(null)
  const passwordRef = useRef<TextInput>(null)
  const shift = useSharedValue(0)
  const shake = useAnimatedStyle(() => ({ transform: [{ translateX: shift.get() }] }))

  // The profile arrives after the first render
  const known = reauth ? profile?.email : undefined
  const [prefilled, setPrefilled] = useState(false)
  if (known && !prefilled) {
    setPrefilled(true)
    setEmail(known)
  }

  const fail = (message: string) => {
    setError(message)
    haptics.error()
    if (motion.reduced) return
    const to = motion.timing(motion.duration.shake)
    const far = motion.shakeShift
    shift.set(withSequence(to(-far), to(far), to(-far), to(0)))
  }

  const submit = async (discardOther = false) => {
    if (busy) return
    if (!email.trim() || !password) return fail('Enter your email and password.')
    setError(null)
    setOtherUnsent(null)
    setBusy(true)
    const result = await signIn(email, password, { discardOther })
    setBusy(false)
    if (result.ok) {
      haptics.commit()
      // A different account: the screens underneath belong to the last one
      if (known && known.toLowerCase() !== email.trim().toLowerCase()) router.dismissTo('/')
    } else if (result.error === 'other_user_has_unsent') setOtherUnsent(result.count)
    else fail(ERRORS[result.error])
  }

  const edit = (set: (v: string) => void) => (value: string) => {
    set(value)
    setError(null)
  }

  const entering = motion.reduced
    ? FadeIn.duration(motion.duration.fast)
    : FadeInDown.duration(motion.duration.enter).withInitialValues({ transform: [{ translateY: space.xxl }] })
  const column = { width: '100%', maxWidth: size.contentMax / 1.5, alignSelf: 'center' } as const

  return (
    <KeyboardAvoidingView behavior="padding" style={[styles.fill, { backgroundColor: colors.surface }]}>
      <StatusBar style="light" />
      <View
        collapsable={false}
        style={[
          styles.hero,
          {
            height: compact ? insets.top + size.emptyTile : Math.round(height * HERO),
            paddingTop: insets.top,
            paddingBottom: radius.sheet,
            backgroundColor: colors.hero.from,
          },
        ]}
      >
        <HeroFill />
        <BridgeDraw tone="white" wordmark={!compact} width={compact ? size.emptyTile : size.emptyMark * 2} />
        {reauth ? (
          <IconButton
            variant="hero"
            icon={X}
            label="Close"
            onPress={() => router.back()}
            style={[styles.close, { top: insets.top + space.xs, right: space.md }]}
          />
        ) : null}
      </View>
      <Animated.View
        collapsable={false}
        entering={entering}
        style={[
          styles.fill,
          elevation.overlay,
          {
            marginTop: -radius.sheet,
            borderTopLeftRadius: radius.sheet,
            borderTopRightRadius: radius.sheet,
            backgroundColor: colors.surface,
          },
        ]}
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[
            styles.content,
            column,
            {
              paddingHorizontal: gap.gutter,
              paddingTop: compact ? space.lg : space.xxxl,
              paddingBottom: (compact ? 0 : insets.bottom) + space.xxl,
              gap: compact ? space.lg : space.xxl,
            },
          ]}
        >
          {tight ? null : (
            <View style={{ gap: space.sm }}>
              <Text variant="display" accessibilityRole="header">
                Sign in
              </Text>
              <Text color="inkMuted">
                {reauth
                  ? 'Sign in again to send your saved work'
                  : 'Use the same email and password as the office system.'}
              </Text>
            </View>
          )}
          <Animated.View collapsable={false} style={[{ gap: space.lg }, shake]}>
            <TextField
              testID="signin-email"
              label="Email"
              value={email}
              onChangeText={edit(setEmail)}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              textContentType="username"
              returnKeyType="next"
              submitBehavior="submit"
              onSubmitEditing={() => passwordRef.current?.focus()}
            />
            <TextField
              ref={passwordRef}
              testID="signin-password"
              label="Password"
              password
              value={password}
              onChangeText={edit(setPassword)}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="current-password"
              textContentType="password"
              returnKeyType="go"
              onSubmitEditing={() => void submit()}
            />
            {error ? (
              <View style={[styles.error, { gap: space.sm }]}>
                <OctagonAlert size={size.icon.sm} color={colors.tone.red.solid} />
                <Text testID="signin-error" variant="label" color="red" accessibilityLiveRegion="polite" style={styles.fill}>
                  {error}
                </Text>
              </View>
            ) : null}
          </Animated.View>
          <View style={styles.bottom}>
            <Button testID="signin-submit" label="Sign in" loading={busy} onPress={() => void submit()} />
          </View>
        </ScrollView>
      </Animated.View>

      <Sheet
        visible={otherUnsent !== null}
        onClose={() => setOtherUnsent(null)}
        title={`${otherUnsent ?? 0} unsent ${
          otherUnsent === 1 ? 'change from another account is' : 'changes from another account are'
        } on this phone`}
        footer={
          <>
            <Button label="Keep them" onPress={() => setOtherUnsent(null)} />
            <Button label="Delete them and sign in" variant="danger" onPress={() => void submit(true)} />
          </>
        }
      >
        <Text color="inkMuted">They can only be sent after that person signs in again.</Text>
      </Sheet>
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  hero: { alignItems: 'center', justifyContent: 'center' },
  close: { position: 'absolute' },
  content: { flexGrow: 1 },
  error: { flexDirection: 'row', alignItems: 'flex-start' },
  bottom: { flexGrow: 1, justifyContent: 'flex-end' },
})
