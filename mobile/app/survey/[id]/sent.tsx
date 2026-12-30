import { Redirect, router, Stack, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'
import { counts } from '@/components/check/model'
import { Moment, type Phase } from '@/components/check/Moment'
import { Review } from '@/components/check/Review'
import { displayName } from '@/components/survey/job'
import { SyncStatus } from '@/components/survey/SyncStatus'
import { Button, Screen, SkeletonCard, Text, useToast } from '@/components/ui'
import { useSurvey, useSyncStatus } from '@/lib/app'
import { useTheme } from '@/theme'

export default function SentScreen() {
  const { id, moment } = useLocalSearchParams<{ id: string; moment?: string }>()
  const { job, capture, photos, loading, submission, withdraw } = useSurvey(id)
  const { state: sync, syncNow } = useSyncStatus()
  const { colors } = useTheme()
  const toast = useToast()
  const [withdrawing, setWithdrawing] = useState(false)
  const { state } = submission
  const celebrating = moment === '1' && state !== 'stuck'
  const header = <Stack.Screen options={{ headerShown: !celebrating, gestureEnabled: !celebrating }} />

  if (!capture) {
    // The moment starts on its own ground, not on a flash of skeleton
    if (moment === '1' && loading) return <View style={{ flex: 1, backgroundColor: colors.hero.from }}>{header}</View>
    return (
      <Screen title="What was sent">
        {loading ? <SkeletonCard /> : <Text color="inkMuted">This survey is not on this phone yet.</Text>}
      </Screen>
    )
  }
  if (state === 'rejected') return <Redirect href={{ pathname: '/survey/[id]/[stage]', params: { id, stage: 'check' } }} />
  if (state === 'none' && !withdrawing) return <Redirect href={{ pathname: '/survey/[id]', params: { id } }} />

  const home = () => router.dismissTo('/')

  if (celebrating) {
    // Queued and the queue moving is sending; queued with nothing moving is saved
    const phase: Phase =
      state === 'sent' ? 'sent' : state === 'sending' || sync === 'syncing' ? 'sending' : 'saved'
    return (
      <>
        {header}
        <Moment
          phase={phase}
          name={job ? displayName(job) : ''}
          stats={counts(capture, photos)}
          onDone={home}
          onView={() => router.replace({ pathname: '/survey/[id]/sent', params: { id } })}
        />
      </>
    )
  }

  const edit = async () => {
    setWithdrawing(true)
    const taken = await withdraw().catch(() => false)
    if (taken) return router.dismissTo({ pathname: '/survey/[id]', params: { id } })
    setWithdrawing(false)
    toast.show({ message: 'It has already gone, so it cannot be changed.' })
  }

  return (
    <>
      {header}
      <Screen
        testID="sent-screen"
        title={state === 'sent' ? 'What was sent' : 'What will be sent'}
        status={<SyncStatus />}
        headerStatus={<SyncStatus compact />}
        footer={
          state === 'stuck' ? (
            <Button testID="try-again" label="Try again" onPress={() => void syncNow()} />
          ) : (
            <Button testID="sent-done" label="Back to today" onPress={home} />
          )
        }
      >
        <Review capture={capture} photos={photos} submission={submission} onEdit={edit} busy={withdrawing} />
      </Screen>
    </>
  )
}
