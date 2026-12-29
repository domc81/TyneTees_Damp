// Read-only for now: Sprint 4 replaces the body with capture.
import { Redirect, useLocalSearchParams } from 'expo-router'
import { View } from 'react-native'
import { Group } from '@/components/survey/Group'
import { SyncStatus } from '@/components/survey/SyncStatus'
import { Screen, SkeletonCard, Text } from '@/components/ui'
import { useSurvey } from '@/lib/app'
import type { Stage } from '@/lib/stages'
import { useTheme } from '@/theme'

const IDS = ['property', 'outside', 'rooms', 'whole', 'check']

export default function StageScreen() {
  const { id, stage } = useLocalSearchParams<{ id: string; stage: string }>()
  const { capture, stages, loading } = useSurvey(id)
  const { colors, radius, space } = useTheme()

  if (!IDS.includes(stage)) return <Redirect href={{ pathname: '/survey/[id]', params: { id } }} />

  const current = stages.find((s) => s.id === stage)
  const left = (s: Stage) =>
    s.outstanding.map((item) => {
      const room = capture?.rooms.find((r) => r.id === item.roomId)?.name
      return (
        <View key={item.id} style={{ flexDirection: 'row', gap: space.md, padding: space.lg }}>
          <View
            accessibilityLabel={item.severity === 'block' ? 'Required' : 'Worth checking'}
            style={{
              width: space.md,
              height: space.md,
              marginTop: space.sm - space.xxs,
              borderRadius: radius.pill,
              backgroundColor: colors.tone[item.severity === 'block' ? 'red' : 'amber'].solid,
            }}
          />
          <Text style={{ flex: 1 }}>{room ? `${room}: ${item.message}` : item.message}</Text>
        </View>
      )
    })
  const summary = (s: Stage) => (
    <Text key="summary" style={{ padding: space.lg }}>
      {s.summary}
    </Text>
  )
  const group = (s: Stage, title: string) => (
    <Group key={s.id} title={title}>
      {s.outstanding.length ? left(s) : summary(s)}
    </Group>
  )
  const wanting = stages.filter((s) => s.id !== 'check' && (s.state !== 'done' || s.outstanding.length))

  return (
    <Screen title={current?.title ?? 'Survey'}>
      <SyncStatus />
      {!current ? (
        loading ? <SkeletonCard /> : <Text color="inkMuted">This survey is not on this phone yet.</Text>
      ) : stage !== 'check' ? (
        group(current, current.outstanding.length ? 'What this needs' : 'Where this stands')
      ) : wanting.length ? (
        wanting.map((s) => group(s, s.title))
      ) : (
        group(current, 'Where this stands')
      )}
      <Text variant="label" color="inkMuted">
        This version of the app cannot record answers for this stage.
      </Text>
    </Screen>
  )
}
