import Constants from 'expo-constants'
import * as Updates from 'expo-updates'
import { useState } from 'react'
import { View } from 'react-native'
import { dayLabel } from '@/components/survey/job'
import { Button, Card, Screen, Sheet, SwitchCard, Text } from '@/components/ui'
import { useJobs, useLock, useServices, useSession, useSyncStatus } from '@/lib/app'
import { dayKey, formatTime } from '@/lib/dates'
import { useTheme } from '@/theme'

function syncedText(at: number | null) {
  if (!at) return 'Not synced yet'
  const date = new Date(at)
  const day = dayLabel(dayKey(date), new Date())
  const time = formatTime(`${date.getHours()}:${date.getMinutes()}`)
  return `Last synced ${day === 'Today' ? 'today' : day} at ${time}`
}

export default function Account() {
  const { profile, pendingCount, signOut } = useSession()
  const { available, enabled, setEnabled } = useLock()
  const { lastSyncedAt } = useJobs()
  const { state, syncNow } = useSyncStatus()
  const services = useServices()
  const { space } = useTheme()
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

  return (
    <Screen title="Account">
      <View style={{ gap: space.xxs }}>
        <Text variant="heading">{profile?.display_name}</Text>
        <Text color="inkMuted">{profile?.email}</Text>
      </View>
      {available ? (
        <SwitchCard
          title="Unlock with fingerprint or face"
          value={enabled}
          onValueChange={(on) => void setEnabled(on)}
        />
      ) : null}
      <Card>
        <Text variant="bodyStrong">Sync</Text>
        <Text variant="label" color="inkMuted">
          {state === 'signed_out'
            ? 'Sign in again to send your saved work'
            : state === 'offline'
              ? `No signal. ${syncedText(lastSyncedAt)}`
              : syncedText(lastSyncedAt)}
        </Text>
        <Button
          label="Sync now"
          variant="secondary"
          size={48}
          loading={state === 'syncing'}
          onPress={() => void syncNow()}
        />
      </Card>
      <Button testID="account-signout" label="Sign out" variant="danger" loading={busy} onPress={() => void leave()} />
      <Text variant="caption" color="inkMuted">
        {`Version ${Constants.expoConfig?.version ?? 'unknown'} · update ${Updates.updateId?.slice(0, 8) ?? 'built in'}`}
      </Text>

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
