// The read-only body for stages that cannot be captured yet.
import { router } from 'expo-router'
import { Check, ChevronRight } from 'lucide-react-native'
import { StyleSheet, View } from 'react-native'
import { Group } from '@/components/survey/Group'
import { CountChip, PressableScale, Screen, SkeletonCard, Text } from '@/components/ui'
import { useSurvey } from '@/lib/app'
import type { Stage, StageId } from '@/lib/stages'
import { useTheme } from '@/theme'
import { stageFrame } from './stageFrame'

export function Outstanding({ id, stage }: { id: string; stage: StageId }) {
  const { capture, stages, loading } = useSurvey(id)
  const { colors, radius, space, size } = useTheme()

  const current = stages.find((s) => s.id === stage)
  const left = (s: Stage) =>
    s.outstanding.map((item) => {
      const room = capture?.rooms.find((r) => r.id === item.roomId)
      const ring = space.sm + space.xxs
      const row = [styles.row, { gap: space.md, padding: space.lg, minHeight: size.target }]
      const content = (
        <>
          <View
            accessibilityLabel={item.severity === 'block' ? 'Required' : 'Worth checking'}
            style={{
              width: ring,
              height: ring,
              borderRadius: radius.pill,
              borderWidth: size.stroke,
              borderColor: colors.faint,
            }}
          />
          <Text style={styles.fill}>{room?.name ? `${room.name}: ${item.message}` : item.message}</Text>
        </>
      )
      if (!room) {
        return (
          <View key={item.id} style={row}>
            {content}
          </View>
        )
      }
      return (
        <PressableScale
          key={item.id}
          accessibilityRole="button"
          kind="none"
          haptic="tap"
          onPress={() => router.push({ pathname: '/survey/[id]/room/[roomId]', params: { id, roomId: room.id } })}
          style={(pressed) => [row, pressed && { backgroundColor: colors.sunken }]}
        >
          {content}
          <ChevronRight size={size.icon.chevron} color={colors.chevron} />
        </PressableScale>
      )
    })
  const summary = (s: Stage) => (
    <View key="summary" style={[styles.row, { gap: space.md, padding: space.lg }]}>
      {s.state === 'done' ? <Check size={size.icon.md} color={colors.tone.green.solid} strokeWidth={3} /> : null}
      <Text style={styles.fill}>{s.summary}</Text>
    </View>
  )
  const group = (s: Stage, title: string) => (
    <Group
      key={s.id}
      title={title}
      trailing={s.outstanding.length ? <CountChip label={`${s.outstanding.length} left`} /> : undefined}
    >
      {s.outstanding.length ? left(s) : summary(s)}
    </Group>
  )
  const wanting = stages.filter((s) => s.id !== 'check' && (s.state !== 'done' || s.outstanding.length))

  return (
    <Screen title={current?.title ?? 'Survey'} {...stageFrame(stages, stage)}>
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

const styles = StyleSheet.create({ row: { flexDirection: 'row', alignItems: 'center' }, fill: { flex: 1 } })
