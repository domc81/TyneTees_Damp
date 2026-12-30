import Constants from 'expo-constants'
import * as Updates from 'expo-updates'
import { Fingerprint, RefreshCw } from 'lucide-react-native'
import { useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { Avatar } from '@/components/Avatar'
import { dayLabel, initials } from '@/components/survey/job'
import { Button, Card, Screen, Sheet, SwitchCard, Text } from '@/components/ui'
import { useJobs, useLock, useServices, useSession, useSyncStatus } from '@/lib/app'
import { dayKey, formatTime } from '@/lib/dates'
import { useTheme } from '@/theme'

/** The sentence in two parts, so the time can be set as a figure. */
function syncedText(at: number | null): [string, string] {
  if (!at) return ['Not synced yet', '']
  const date = new Date(at)
  const day = dayLabel(dayKey(date), new Date())
  const time = formatTime(`${date.getHours()}:${date.getMinutes()}`)
  return [`Last synced ${day === 'Today' ? 'today' : day} at `, time]
}

export default function Account() {
  const { profile, pendingCount, signOut } = useSession()
  const { available, enabled, setEnabled } = useLock()
  const { lastSyncedAt } = useJobs()
  const { state, syncNow } = useSyncStatus()
  const services = useServices()
  const { colors, radius, space, size } = useTheme()
  const [busy, setBusy] = useState(false)
  const [unsent, setUnsent] = useState<number | null>(null)

  const leave = async () => {
    if (!pendingCount) return signOut()
    setBusy(true)
    await syncNow().catch(() => {})
    // Read again: the hook's count has not caught up with the send yet
    const left = (await services?.repo.pendingCount()) ?? pendingCount
    setBusy(false)
    if (left) setUnsent(left)
    else await signOut()
  }

  const name = profile?.display_name ?? ''
  const [before, time] = syncedText(lastSyncedAt)
  const lead = state === 'offline' ? 'No signal. ' : ''

  return (
    <Screen
      title="Account"
      titleContent={
        <View style={[styles.centred, { gap: space.md, paddingTop: space.sm }]}>
          <Avatar initials={initials(name)} diameter={size.key + space.sm} />
          <View style={[styles.centred, styles.across, { gap: space.xxs }]}>
            <Text variant="title" accessibilityRole="header" style={styles.text}>
              {name}
            </Text>
            <Text variant="label" color="inkMuted" numberOfLines={1} ellipsizeMode="middle">
              {profile?.email}
            </Text>
          </View>
        </View>
      }
    >
      <Card>
        <View style={[styles.row, { gap: space.md }]}>
          <View
            style={[
              styles.tile,
              { width: size.tile, height: size.tile, borderRadius: radius.tile, backgroundColor: colors.sunken },
            ]}
          >
            <RefreshCw size={size.icon.md} color={colors.inkMuted} />
          </View>
          <View style={[styles.fill, { gap: space.xxs }]}>
            <Text variant="bodyStrong">Sync</Text>
            <Text variant="label" color="inkMuted">
              {state === 'signed_out' ? (
                'Sign in again to send your saved work'
              ) : (
                <>
                  {lead + before}
                  <Text variant="numeralSmall">{time}</Text>
                </>
              )}
            </Text>
          </View>
        </View>
        <Button
          label="Sync now"
          variant="secondary"
          size={48}
          loading={state === 'syncing'}
          onPress={() => void syncNow()}
        />
      </Card>
      {available ? (
        <SwitchCard
          title="Unlock with fingerprint or face"
          icon={Fingerprint}
          value={enabled}
          onValueChange={(on) => void setEnabled(on)}
        />
      ) : null}
      <Text variant="caption" color="inkSubtle" style={styles.text}>
        {`Version ${Constants.expoConfig?.version ?? 'unknown'} · update ${Updates.updateId?.slice(0, 8) ?? 'built in'}`}
      </Text>
      <Button testID="account-signout" label="Sign out" variant="danger" loading={busy} onPress={() => void leave()} />

      <Sheet
        visible={unsent !== null}
        onClose={() => setUnsent(null)}
        title={`${unsent ?? 0} ${unsent === 1 ? 'change has' : 'changes have'} not reached the office`}
        footer={
          <>
            <Button label="Stay signed in" onPress={() => setUnsent(null)} />
            <Button
              label="Sign out and delete"
              variant="danger"
              onPress={() => {
                setUnsent(null)
                void signOut()
              }}
            />
          </>
        }
      >
        <Text color="inkMuted">Signing out deletes them from this phone.</Text>
      </Sheet>
    </Screen>
  )
}

const styles = StyleSheet.create({
  centred: { alignItems: 'center' },
  across: { alignSelf: 'stretch' },
  row: { flexDirection: 'row', alignItems: 'center' },
  tile: { alignItems: 'center', justifyContent: 'center' },
  fill: { flex: 1 },
  text: { textAlign: 'center' },
})
