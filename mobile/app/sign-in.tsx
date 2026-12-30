import { router } from 'expo-router'
import { X } from 'lucide-react-native'
import { useRef, useState } from 'react'
import {
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { TextField } from '@/components/TextField'
import { useKeyboardHeight } from '@/components/useKeyboardHeight'
import { BridgeMark, Button, haptics, Sheet, Text } from '@/components/ui'
import { useSession } from '@/lib/app'
import type { SignInError } from '@/lib/session'
import { useTheme } from '@/theme'

const ERRORS: Record<SignInError, string> = {
  invalid_credentials: 'That email and password do not match. Check both and try again.',
  offline: 'You need a connection the first time you sign in. Check your signal and try again.',
  password_change_required: 'Set your new password at ttdp.dc81.io first, then sign in here.',
  not_allowed: 'This account cannot use the survey app. Ask the office to check your access.',
  server: 'The office system did not respond properly. Try again in a minute.',
}

export default function SignIn() {
  const { status, profile, signIn } = useSession()
  const { colors, space, size, gap } = useTheme()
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

  // The profile arrives after the first render
  const known = reauth ? profile?.email : undefined
  const [prefilled, setPrefilled] = useState(false)
  if (known && !prefilled) {
    setPrefilled(true)
    setEmail(known)
  }

  const submit = async (discardOther = false) => {
    if (busy) return
    if (!email.trim() || !password) return setError('Enter your email and password.')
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
    else setError(ERRORS[result.error])
  }

  const edit = (set: (v: string) => void) => (value: string) => {
    set(value)
    setError(null)
  }

  return (
    <KeyboardAvoidingView behavior="padding" style={[styles.fill, { backgroundColor: colors.ground }]}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.column,
          {
            maxWidth: size.contentMax / 1.5,
            paddingHorizontal: gap.gutter,
            paddingTop: insets.top + space.sm,
            paddingBottom: insets.bottom + space.xxl,
            gap: compact ? space.lg : space.xxl,
          },
        ]}
      >
        {reauth ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close"
            onPress={() => router.back()}
            style={[styles.close, { width: size.targetSm, height: size.targetSm }]}
          >
            <X size={size.icon.lg} color={colors.accentInk} />
          </Pressable>
        ) : null}
        {tight ? null : (
          <>
            <View style={[styles.brand, { minHeight: compact ? 0 : height * (reauth ? 0.2 : 0.3) }]}>
              <BridgeMark
                wordmark={!compact}
                width={compact ? size.illustration.width / 2 : size.illustration.width}
              />
            </View>
            <View style={{ gap: space.sm }}>
              <Text variant="title" accessibilityRole="header">
                Sign in
              </Text>
              <Text color="inkMuted">
                {reauth
                  ? 'Sign in again to send your saved work'
                  : 'Use the same email and password as the office system.'}
              </Text>
            </View>
          </>
        )}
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
          <Text testID="signin-error" variant="label" color="red" accessibilityLiveRegion="polite">
            {error}
          </Text>
        ) : null}
        <Button testID="signin-submit" label="Sign in" loading={busy} onPress={() => void submit()} />
      </ScrollView>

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
  column: { width: '100%', alignSelf: 'center', flexGrow: 1 },
  brand: { alignItems: 'center', justifyContent: 'center' },
  close: { alignItems: 'center', justifyContent: 'center', alignSelf: 'flex-end' },
})
