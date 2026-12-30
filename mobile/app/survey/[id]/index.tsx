import { router, useFocusEffect, useLocalSearchParams } from 'expo-router'
import { Check, CloudUpload, MapPin } from 'lucide-react-native'
import { useCallback, useState } from 'react'
import { StyleSheet, View, useWindowDimensions } from 'react-native'
import { AboutJob } from '@/components/survey/AboutJob'
import { displayName, shownAddress, whenText } from '@/components/survey/job'
import { StageList } from '@/components/survey/StageList'
import { SyncStatus } from '@/components/survey/SyncStatus'
import { useNow } from '@/components/survey/useNow'
import {
  Button,
  Card,
  EmptyState,
  MetaRow,
  ProgressRing,
  RingSkeleton,
  RowsSkeleton,
  Screen,
  Text,
  useMinimumLoading,
} from '@/components/ui'
import { useJobs, useSurvey, useSyncStatus } from '@/lib/app'
import { nextStage, progress, type Stage, type StageId } from '@/lib/stages'
import { useTheme } from '@/theme'

const WIDE = 700

/**
 * The stages as last seen. They wait while another screen is on top, so the ring and
 * the line move when the surveyor comes back rather than out of sight.
 */
function useSeenStages(stages: Stage[]) {
  const [focused, setFocused] = useState(true)
  useFocusEffect(
    useCallback(() => {
      setFocused(true)
      return () => setFocused(false)
    }, [])
  )
  const key = stages.map((s) => `${s.state} ${s.summary}`).join('|')
  const [seen, setSeen] = useState({ key, stages })
  if (focused && seen.key !== key) setSeen({ key, stages })
  return seen.stages
}

export default function SurveyHome() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const survey = useSurvey(id)
  const { job, downloaded, loading, error, retry } = survey
  const stages = useSeenStages(survey.stages)
  const { jobs } = useJobs()
  const { state } = useSyncStatus()
  const { colors, radius, space, size, gap, type } = useTheme()
  const wide = useWindowDimensions().width >= WIDE
  const now = useNow()

  const ready = downloaded && !!job
  const opening = useMinimumLoading(loading && !ready)
  const { done, total } = progress(stages)
  const next = nextStage(stages)
  const check = stages.find((s) => s.id === 'check')
  const submitted = !!job?.survey_completed
  const waiting = !!jobs.find((j) => j.id === id)?.waiting
  const go = (stage: StageId) => router.push({ pathname: '/survey/[id]/[stage]', params: { id, stage } })
  const started = stages.some((s) => s.state !== 'todo')
  const address = job ? shownAddress(job) : ''

  const header = job ? (
    <View style={{ gap: space.sm }}>
      <Text variant="overline" color="accentInk" style={styles.figures}>
        {[job.project_number, whenText(job, now)].filter(Boolean).join(' · ')}
      </Text>
      <Text
        variant="display"
        accessibilityRole="header"
        numberOfLines={2}
        adjustsFontSizeToFit
        // Down to the size of a large title before a third line would be needed
        minimumFontScale={type.title.fontSize / type.display.fontSize}
      >
        {displayName(job)}
      </Text>
      {address ? <MetaRow icon={MapPin}>{address}</MetaRow> : null}
    </View>
  ) : undefined

  const summary = () => {
    const first = next?.outstanding.find((c) => c.severity === 'block')?.message ?? next?.summary
    const heading = submitted || !next ? 'Submitted' : `Next: ${next.title}`
    return (
      <Card testID="survey-summary">
        <View style={[styles.row, { gap: space.xl }]}>
          <ProgressRing testID="survey-ring" done={done} total={total} />
          <View style={[styles.fill, { gap: space.xs }]}>
            <Text variant="heading">{heading}</Text>
            {!submitted && first ? (
              <Text variant="label" color="inkMuted">
                {first}
              </Text>
            ) : null}
            {!submitted && check && check.summary !== first ? (
              <Text variant="caption" color="inkSubtle">
                {check.summary}
              </Text>
            ) : null}
          </View>
        </View>
      </Card>
    )
  }

  const banner = () => {
    const Icon = waiting ? CloudUpload : Check
    const tone = waiting ? 'amber' : 'green'
    return (
      <Card tone={tone}>
        <View style={[styles.row, { gap: space.md }]}>
          <View
            style={[
              styles.disc,
              { width: size.tile, height: size.tile, borderRadius: radius.pill, backgroundColor: colors.tone[tone].solid },
            ]}
          >
            <Icon size={size.icon.lg} color={colors.scrimInk} strokeWidth={size.stroke + 0.5} />
          </View>
          <Text variant="bodyStrong" color={tone} style={styles.fill}>
            {waiting ? 'Submitted, waiting for signal' : 'Sent to the office'}
          </Text>
        </View>
      </Card>
    )
  }

  const body = () => {
    if (opening) {
      return (
        <>
          <RingSkeleton />
          <RowsSkeleton />
        </>
      )
    }
    if (!ready) {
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
        {submitted ? banner() : null}
        {summary()}
        <SyncStatus />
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
      titleContent={header}
      status={ready && !opening ? undefined : <SyncStatus />}
      headerStatus={<SyncStatus compact />}
      footer={
        ready && !opening && !submitted && next ? (
          <Button
            testID="survey-continue"
            label={next.id === 'check' ? next.title : `${started ? 'Continue' : 'Start'} with ${next.title}`}
            onPress={() => go(next.id)}
          />
        ) : undefined
      }
    >
      {body()}
    </Screen>
  )
}

const styles = StyleSheet.create({
  figures: { textTransform: 'none', fontVariant: ['tabular-nums'] },
  row: { flexDirection: 'row', alignItems: 'center' },
  disc: { alignItems: 'center', justifyContent: 'center' },
  columns: { flexDirection: 'row', alignItems: 'flex-start' },
  fill: { flex: 1 },
})
