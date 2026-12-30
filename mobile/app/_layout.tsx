import { DarkTheme, DefaultTheme, router, Stack, ThemeProvider, usePathname, type Href } from 'expo-router'
import { useFonts } from 'expo-font'
import * as SplashScreen from 'expo-splash-screen'
import { StatusBar } from 'expo-status-bar'
import * as SystemUI from 'expo-system-ui'
import { useCallback, useEffect, useRef, useState } from 'react'
import { AppState, StyleSheet, View } from 'react-native'
import { Cover } from '@/components/Cover'
import { EmptyState, ToastProvider, useToast } from '@/components/ui'
import { AppProvider, useLock, useSession } from '@/lib/app'
import { useTalkFallback } from '@/lib/talk'
import { fonts, useTheme } from '@/theme'

SplashScreen.preventAutoHideAsync().catch(() => {})
const hideSplash = () => void SplashScreen.hideAsync()

function StartError({ message, retry }: { message: string; retry: () => void }) {
  const { colors, gap } = useTheme()
  useEffect(hideSplash, [])
  return (
    <View style={[styles.center, { backgroundColor: colors.ground, padding: gap.gutter }]}>
      <EmptyState
        variant="error"
        title="Something went wrong"
        message={message}
        action={{ label: 'Try again', onPress: retry }}
      />
    </View>
  )
}

/** Unlocking rebuilds the stack, so put the surveyor back where they were. */
function useResume(locked: boolean) {
  const pathname = usePathname()
  const last = useRef('/')
  const wasLocked = useRef(false)
  useEffect(() => {
    if (locked) {
      wasLocked.current = true
      return
    }
    if (!wasLocked.current) {
      last.current = pathname
      return
    }
    wasLocked.current = false
    const path = last.current
    if (path === '/' || path === '/sign-in' || path === '/lock') return
    const stage = path.match(/^(\/survey\/[^/]+)\/[^/]+$/)
    if (stage) router.push(stage[1] as Href)
    router.push(path as Href)
  }, [locked, pathname])
}

/** True while the app is not in front, so its preview shows no customer details. */
function useAway() {
  const [away, setAway] = useState(false)
  useEffect(() => {
    const sub = AppState.addEventListener('change', (next) => setAway(next !== 'active'))
    return () => sub.remove()
  }, [])
  return away
}

/** Says, without getting in the way, that words were kept but no suggestions came. */
function TalkFallback() {
  const { show } = useToast()
  const tell = useCallback((message: string) => show({ message }), [show])
  useTalkFallback(tell)
  return null
}

function Navigator() {
  const { status } = useSession()
  const { locked } = useLock()
  const { colors, type } = useTheme()
  const { dismiss } = useToast()
  const away = useAway()
  const loading = status === 'loading'
  const signedIn = status === 'signed_in' || status === 'expired'
  const isLocked = signedIn && locked
  const open = signedIn && !isLocked
  useResume(isLocked)

  useEffect(() => {
    if (!loading) hideSplash()
  }, [loading])
  useEffect(() => {
    if (isLocked) dismiss()
  }, [isLocked, dismiss])

  if (loading) return null
  return (
    <>
      <Stack
        screenOptions={{
          title: '',
          headerStyle: { backgroundColor: colors.ground },
          headerShadowVisible: false,
          headerTintColor: colors.accentInk,
          headerTitleStyle: { color: colors.ink, fontFamily: type.heading.fontFamily },
          headerBackButtonDisplayMode: 'minimal',
          contentStyle: { backgroundColor: colors.ground },
        }}
      >
        <Stack.Protected guard={open}>
          <Stack.Screen name="index" options={{ headerShown: false }} />
          <Stack.Screen name="surveys" />
          <Stack.Screen name="survey/[id]/index" />
          <Stack.Screen name="survey/[id]/[stage]" />
          <Stack.Screen name="survey/[id]/sent" />
          <Stack.Screen name="survey/[id]/room/[roomId]" />
          <Stack.Screen name="survey/[id]/works/[roomId]" />
          <Stack.Screen name="survey/[id]/photo/[photoId]" />
          <Stack.Screen name="account" options={{ presentation: 'modal' }} />
        </Stack.Protected>
        <Stack.Protected guard={status === 'signed_out' || (status === 'expired' && !isLocked)}>
          <Stack.Screen
            name="sign-in"
            options={{ headerShown: false, presentation: status === 'expired' ? 'modal' : 'card' }}
          />
        </Stack.Protected>
        <Stack.Protected guard={isLocked}>
          <Stack.Screen name="lock" options={{ headerShown: false, animation: 'none' }} />
        </Stack.Protected>
      </Stack>
      {away && signedIn ? (
        <View style={StyleSheet.absoluteFill}>
          <Cover />
        </View>
      ) : null}
    </>
  )
}

export default function RootLayout() {
  const { scheme, colors } = useTheme()
  const base = scheme === 'dark' ? DarkTheme : DefaultTheme

  useEffect(() => {
    SystemUI.setBackgroundColorAsync(colors.ground).catch(() => {})
  }, [colors])

  // The splash stays up until the type is ready. If it cannot load, the phone's own font is used.
  const [fontsReady, fontsFailed] = useFonts(fonts)
  if (!fontsReady && !fontsFailed) return null

  return (
    <ThemeProvider
      value={{
        ...base,
        colors: {
          ...base.colors,
          primary: colors.accentInk,
          background: colors.ground,
          card: colors.ground,
          text: colors.ink,
          border: colors.separator,
        },
      }}
    >
      <ToastProvider>
        <AppProvider renderError={(message, retry) => <StartError message={message} retry={retry} />}>
          <TalkFallback />
          <Navigator />
        </AppProvider>
      </ToastProvider>
      <StatusBar style="auto" />
    </ThemeProvider>
  )
}

const styles = StyleSheet.create({ center: { flex: 1, justifyContent: 'center' } })
