import { router, useFocusEffect, useLocalSearchParams } from 'expo-router'
import { Check, CloudUpload, MapPin, OctagonAlert, TriangleAlert } from 'lucide-react-native'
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
import { useSurvey, useSyncStatus } from '@/lib/app'
import { nextStage, progress, type Stage, type StageId } from '@/lib/stages'
import { useTheme } from '@/theme'

const WIDE = 700

/** What the survey says about itself once submit has been pressed. */
const SENDING = {
  sent: { text: 'Sent to the office', short: 'Submitted', tone: 'green', icon: Check },
  waiting: { text: 'Submitted, waiting to send', short: 'Waiting to send', tone: 'amber', icon: CloudUpload },
  sending: { text: 'Sending to the office', short: 'Sending', tone: 'amber', icon: CloudUpload },
  stuck: { text: 'Not sent yet', short: 'Not sent yet', tone: 'amber', icon: TriangleAlert },
  rejected: {
    text: 'The office system found something else to finish',
    short: 'Not sent',
    tone: 'red',
    icon: OctagonAlert,
  },
} as const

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
  const { state } = useSyncStatus()
  const { colors, radius, space, size, gap, type } = useTheme()
  const wide = useWindowDimensions().width >= WIDE
  const now = useNow()

  const ready = downloaded && !!job
  const opening = useMinimumLoading(loading && !ready)
  const { done, total } = progress(stages)
  const next = nextStage(stages)
  const check = stages.find((s) => s.id === 'check')
  const { submission, readOnly } = survey
  const submitted = readOnly || !!job?.survey_completed
  const rejected = !submitted && submission.state === 'rejected'
  const status = submitted
    ? SENDING[submission.state === 'none' || submission.state === 'rejected' ? 'sent' : submission.state]
    : rejected
      ? SENDING.rejected
      : null
  const view = () => router.push({ pathname: '/survey/[id]/sent', params: { id } })
  const go = (stage: StageId) =>
    submitted ? view() : router.push({ pathname: '/survey/[id]/[stage]', params: { id, stage } })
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
    const heading = status?.short ?? (next ? `Next: ${next.title}` : 'Submitted')
    return (
      <Card testID="survey-summary">
        <View style={[styles.row, { gap: space.xl }]}>
          <ProgressRing testID="survey-ring" done={done} total={total} />
          <View style={[styles.fill, { gap: space.xs }]}>
            <Text variant="heading">{heading}</Text>
            {!status && first ? (
              <Text variant="label" color="inkMuted">
                {first}
              </Text>
            ) : null}
            {!status && check && check.summary !== first ? (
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
    if (!status) return null
    const { icon: Icon, tone, text } = status
    return (
      <Card testID="survey-banner" tone={tone}>
        <View style={[styles.row, { gap: space.md }]}>
          <View
            style={[
              styles.disc,
              { width: size.tile, height: size.tile, borderRadius: radius.pill, backgroundColor: colors.tone[tone].solid },
            ]}
          >
            <Icon size={size.icon.lg} color={colors.scrimInk} strokeWidth={size.stroke + 0.5} />
          </View>
          <View style={[styles.fill, { gap: space.xxs }]}>
            <Text variant="bodyStrong" color={tone}>
              {text}
            </Text>
            {submission.state === 'stuck' && submission.reason ? (
              <Text variant="label">{submission.reason}</Text>
            ) : null}
          </View>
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
        {banner()}
        {summary()}
        <SyncStatus />
        <View style={[wide && styles.columns, { gap: gap.group }]}>
          <View style={wide && styles.fill}>
            <StageList
              stages={submitted ? stages.map((s) => (s.id === 'check' ? { ...s, summary: status!.short } : s)) : stages}
              onPress={go}
            />
          </View>
          <View style={wide && styles.fill}>
            <AboutJob job={job} />
          </View>
        </View>
      </>
    )
  }

  const footer = () => {
    if (!ready || opening) return undefined
    if (submitted) {
      const unsent = submission.state === 'waiting' || submission.state === 'stuck'
      return <Button testID="survey-view" label={unsent ? 'View what will be sent' : 'View what was sent'} onPress={view} />
    }
    if (rejected) return <Button testID="survey-continue" label="Check & submit" onPress={() => go('check')} />
    if (!next) return undefined
    return (
      <Button
        testID="survey-continue"
        label={next.id === 'check' ? next.title : `${started ? 'Continue' : 'Start'} with ${next.title}`}
        onPress={() => go(next.id)}
      />
    )
  }

  return (
    <Screen
      testID="survey-home"
      title={job ? displayName(job) : 'Survey'}
      titleContent={header}
      status={ready && !opening ? undefined : <SyncStatus />}
      headerStatus={<SyncStatus compact />}
      footer={footer()}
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
