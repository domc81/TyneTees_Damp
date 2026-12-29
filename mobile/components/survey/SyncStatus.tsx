import { router } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'
import { Button, Sheet, SyncPill, Text, useToast } from '@/components/ui'
import { useJobs, useSyncStatus } from '@/lib/app'
import { useTheme } from '@/theme'
import { displayName } from './job'

/** The sync pill plus whatever tapping it should do in the current state. */
export function SyncStatus() {
  const { state, waiting, blocked, syncNow } = useSyncStatus()
  const { jobs } = useJobs()
  const { space } = useTheme()
  const toast = useToast()
  const [open, setOpen] = useState(false)

  const press = () => {
    if (state === 'signed_out') return router.push('/sign-in')
    if (state === 'attention') return setOpen(true)
    if (state === 'offline') toast.show({ message: 'No signal. Your work is saved on this phone.' })
    void syncNow()
  }

  return (
    <>
      <SyncPill state={state} waiting={state === 'attention' ? blocked.length : waiting} onPress={press} />
      <Sheet visible={open && blocked.length > 0} onClose={() => setOpen(false)} title="Needs attention">
        {blocked.map(({ surveyId, reason }) => {
          const job = jobs.find((j) => j.id === surveyId)
          return (
            <View key={surveyId} style={{ gap: space.sm, paddingBottom: space.md }}>
              <Text variant="bodyStrong">{job ? displayName(job) : 'Survey'}</Text>
              <Text variant="label" color="inkMuted">
                {reason}
              </Text>
              <Button
                label="Open survey"
                variant="secondary"
                onPress={() => {
                  setOpen(false)
                  router.push({ pathname: '/survey/[id]', params: { id: surveyId } })
                }}
              />
              <Button
                label="Try again"
                variant="quiet"
                onPress={() => {
                  setOpen(false)
                  void syncNow()
                }}
              />
            </View>
          )
        })}
      </Sheet>
    </>
  )
}
