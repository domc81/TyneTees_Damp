import { Check, CloudOff, CloudUpload, LogIn, RefreshCw, TriangleAlert, type LucideIcon } from 'lucide-react-native'
import { Pressable, StyleSheet, View } from 'react-native'
import { useTheme } from '@/theme'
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

export function SyncPill({ state, waiting, onPress, testID = 'sync-pill' }: SyncPillProps) {
  const { colors, radius, space, size } = useTheme()
  const Icon = ICONS[state]
  const alert = state === 'attention' || state === 'signed_out' ? colors.tone.amber : undefined
  const text = syncText(state, waiting)
  const content = (
    <>
      <Icon
        size={size.icon.sm}
        color={alert ? alert.ink : state === 'synced' ? colors.tone.green.solid : colors.inkMuted}
      />
      {/* Wraps instead of truncating on narrow phones and large font sizes */}
      <Text variant="caption" color={alert ? 'amber' : 'inkMuted'} style={styles.text}>
        {text}
      </Text>
    </>
  )
  const style = [
    styles.pill,
    {
      gap: space.sm,
      paddingHorizontal: space.md,
      paddingVertical: space.sm,
      borderRadius: radius.pill,
      backgroundColor: alert ? alert.soft : colors.sunken,
    },
  ]
  if (!onPress) {
    return (
      <View testID={testID} accessible accessibilityRole="text" accessibilityLabel={text} style={style}>
        {content}
      </View>
    )
  }
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={text}
      onPress={onPress}
      style={({ pressed }) => [style, { minHeight: size.targetSm, opacity: pressed ? 0.6 : 1 }]}
    >
      {content}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  pill: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', maxWidth: '100%' },
  text: { flexShrink: 1 },
})
