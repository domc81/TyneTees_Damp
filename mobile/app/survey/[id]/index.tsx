import { router, useLocalSearchParams } from 'expo-router'
import { CircleCheck } from 'lucide-react-native'
import { StyleSheet, View, useWindowDimensions } from 'react-native'
import { AboutJob } from '@/components/survey/AboutJob'
import { displayName, shownAddress, whenText } from '@/components/survey/job'
import { StageList } from '@/components/survey/StageList'
import { SyncStatus } from '@/components/survey/SyncStatus'
import { useNow } from '@/components/survey/useNow'
import { Button, Card, EmptyState, ProgressBar, Screen, Skeleton, Text } from '@/components/ui'
import { useJobs, useSurvey, useSyncStatus } from '@/lib/app'
import { nextStage, progress, type StageId } from '@/lib/stages'
import { useTheme } from '@/theme'

const WIDE = 700

function Loading() {
  const { space, size } = useTheme()
  return (
    <View accessibilityLabel="Loading" style={{ gap: space.lg }}>
      <Skeleton width="40%" />
      <Skeleton height={size.progress} />
      <Card>
        {[0, 1, 2, 3, 4].map((i) => (
          <View key={i} style={{ flexDirection: 'row', gap: space.lg, paddingVertical: space.sm }}>
            <Skeleton width={size.icon.xl} height={size.icon.xl} radius={size.icon.xl} />
            <View style={{ flex: 1, gap: space.sm }}>
              <Skeleton width="44%" />
              <Skeleton width="30%" />
            </View>
          </View>
        ))}
      </Card>
    </View>
  )
}

export default function SurveyHome() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { job, stages, downloaded, loading, error, retry } = useSurvey(id)
  const { jobs } = useJobs()
  const { state } = useSyncStatus()
  const { colors, radius, space, size, gap } = useTheme()
  const wide = useWindowDimensions().width >= WIDE
  const now = useNow()

  const ready = downloaded && !!job
  const { done, total } = progress(stages)
  const next = nextStage(stages)
  const submitted = !!job?.survey_completed
  const waiting = !!jobs.find((j) => j.id === id)?.waiting
  const go = (stage: StageId) => router.push({ pathname: '/survey/[id]/[stage]', params: { id, stage } })
  const started = stages.some((s) => s.state !== 'todo')

  const body = () => {
    if (!ready) {
      if (loading) return <Loading />
      const offline = state === 'offline'
      return (
        <EmptyState
          variant={offline ? 'offline' : 'error'}
          title={offline ? 'Not on this phone yet' : 'This survey could not be opened'}
          message={
            offline
              ? 'There is no signal to fetch it. Connect, then try again.'
              : (error ?? 'Try again, or check with the office that it is still yours.')
          }
          action={{ label: 'Try again', onPress: () => void retry() }}
        />
      )
    }
    return (
      <>
        {submitted ? (
          <View
            style={[
              styles.banner,
              {
                gap: space.md,
                padding: space.lg,
                borderRadius: radius.card,
                backgroundColor: colors.tone.green.soft,
              },
            ]}
          >
            <CircleCheck size={size.icon.lg} color={colors.tone.green.ink} />
            <Text variant="bodyStrong" color="green" style={styles.fill}>
              {waiting ? 'Submitted, waiting for signal' : 'Sent to the office'}
            </Text>
          </View>
        ) : null}
        <View style={{ gap: space.sm }}>
          <Text variant="label" color="inkMuted">{`${done} of ${total} done`}</Text>
          <ProgressBar value={done / total} accessibilityLabel={`${done} of ${total} done`} />
        </View>
        <View style={[wide && styles.columns, { gap: gap.group }]}>
          <View style={wide && styles.fill}>
            <StageList stages={stages} onPress={go} />
          </View>
          <View style={wide && styles.fill}>
            <AboutJob job={job} />
          </View>
        </View>
      </>
    )
  }

  return (
    <Screen
      testID="survey-home"
      title={job ? displayName(job) : 'Survey'}
      eyebrow={job ? [job.project_number, whenText(job, now)].filter(Boolean).join(' · ') : undefined}
      subtitle={job ? shownAddress(job) || undefined : undefined}
      footer={
        ready && !submitted && next ? (
          <Button
            testID="survey-continue"
            label={next.id === 'check' ? next.title : `${started ? 'Continue' : 'Start'} with ${next.title}`}
            onPress={() => go(next.id)}
          />
        ) : undefined
      }
    >
      <SyncStatus />
      {body()}
    </Screen>
  )
}

const styles = StyleSheet.create({
  banner: { flexDirection: 'row', alignItems: 'center' },
  columns: { flexDirection: 'row', alignItems: 'flex-start' },
  fill: { flex: 1 },
})
