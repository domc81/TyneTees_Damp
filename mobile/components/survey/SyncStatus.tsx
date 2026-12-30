import { router } from 'expo-router'
import { TriangleAlert } from 'lucide-react-native'
import { useState } from 'react'
import { View } from 'react-native'
import { Button, Sheet, StatusChip, SyncDisc, SyncPill, syncText, Text, useToast } from '@/components/ui'
import { useJobs, useSyncStatus } from '@/lib/app'
import { useTheme } from '@/theme'
import { displayName } from './job'

/** The sync pill plus whatever tapping it should do. `compact` is the disc for a collapsed header. */
export function SyncStatus({ compact }: { compact?: boolean }) {
  const Form = compact ? SyncDisc : SyncPill
  const { state, waiting, blocked, syncNow } = useSyncStatus()
  const { jobs } = useJobs()
  const { colors, radius, space, size } = useTheme()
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
      <Form state={state} waiting={state === 'attention' ? blocked.length : waiting} onPress={press} />
      <Sheet
        visible={open && blocked.length > 0}
        onClose={() => setOpen(false)}
        title="Needs attention"
        footer={
          <Button
            label="Try again"
            onPress={() => {
              setOpen(false)
              void syncNow()
            }}
          />
        }
      >
        {blocked.length > 1 ? <Text color="inkMuted">{syncText('attention', blocked.length)}</Text> : null}
        {blocked.map(({ surveyId, reason }) => {
          const job = jobs.find((j) => j.id === surveyId)
          return (
            <View
              key={surveyId}
              style={{
                gap: space.md,
                padding: space.lg,
                borderRadius: radius.lg,
                borderWidth: size.hairline,
                borderColor: colors.separator,
              }}
            >
              <View style={{ flexDirection: 'row', gap: space.md }}>
                <View
                  style={{
                    width: size.tile,
                    height: size.tile,
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderRadius: radius.tile,
                    backgroundColor: colors.tone.amber.soft,
                  }}
                >
                  <TriangleAlert size={size.icon.md} color={colors.tone.amber.solid} />
                </View>
                <View style={{ flex: 1, gap: space.xs }}>
                  <Text variant="bodyStrong">{job ? displayName(job) : 'Survey'}</Text>
                  <Text variant="label" color="inkMuted">
                    {reason}
                  </Text>
                  <StatusChip label="Needs attention" icon={TriangleAlert} tone="amber" />
                </View>
              </View>
              <Button
                label="Open survey"
                variant="outline"
                size={48}
                onPress={() => {
                  setOpen(false)
                  router.push({ pathname: '/survey/[id]', params: { id: surveyId } })
                }}
              />
            </View>
          )
        })}
      </Sheet>
    </>
  )
}
