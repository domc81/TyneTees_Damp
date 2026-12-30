import { MapPin, Navigation, StickyNote } from 'lucide-react-native'
import { StyleSheet, View } from 'react-native'
import {
  BridgeMark,
  Button,
  Card,
  IconButton,
  ISSUE_META,
  MetaRow,
  Numeral,
  ProgressRing,
  StatusChip,
  Text,
} from '@/components/ui'
import { useSurvey } from '@/lib/app'
import type { JobEntry } from '@/lib/repo'
import { progress } from '@/lib/stages'
import { useTheme } from '@/theme'
import { activeBooking, clock, displayName, fullAddress, issuesOf, relativeTime, shownAddress } from './job'
import { useOpenLink } from './useOpenLink'

type Props = { job: JobEntry; now: Date; onOpen: (job: JobEntry) => void }

/** The next survey of the day: the one thing Today is for. */
export function HeroCard({ job, now, onOpen }: Props) {
  const { colors, radius, space, size, gap } = useTheme()
  const { stages, downloaded } = useSurvey(job.id)
  const { navigate } = useOpenLink()
  const booking = activeBooking(job)!
  const started = downloaded && stages.some((s) => s.state !== 'todo')
  const { done, total } = progress(stages)
  const address = fullAddress(job)
  const time = clock(booking.start_time)
  const relative = relativeTime(booking, now)

  return (
    <Card
      testID="today-hero"
      variant="hero"
      style={{ padding: space.xxl, gap: space.lg }}
      watermark={
        <View
          collapsable={false}
          pointerEvents="none"
          style={[styles.watermark, { top: space.huge, right: -size.illustration.width / 3 }]}
        >
          <BridgeMark width={size.illustration.width} tone="white" />
        </View>
      }
    >
      <View style={{ gap: space.xs }}>
        <View style={[styles.spread, { gap: gap.row }]}>
          <Text variant="overline" color="heroInkMuted">
            Next survey
          </Text>
          <View style={[styles.chips, { gap: gap.row }]}>
            {issuesOf(job).map((issue) => (
              <StatusChip key={issue} label={ISSUE_META[issue].name} icon={ISSUE_META[issue].icon} tone={issue} />
            ))}
          </View>
        </View>
        <View style={[styles.time, { gap: gap.row }]}>
          <Numeral value={time.value} unit={time.unit} size="hero" color="heroInk" />
          {relative ? (
            <Text testID="today-relative" variant="label" color="heroInkMuted" style={styles.relative}>
              {relative}
            </Text>
          ) : null}
        </View>
      </View>
      <View style={{ gap: space.xs }}>
        <Text variant="title" color="heroInk">
          {displayName(job)}
        </Text>
        {address ? (
          <MetaRow icon={MapPin} onHero>
            {shownAddress(job)}
          </MetaRow>
        ) : null}
      </View>
      {job.reported_problem || booking.notes ? (
        <View style={{ gap: space.sm, padding: space.md, borderRadius: radius.md, backgroundColor: colors.heroWell }}>
          {job.reported_problem ? <Text color="heroInk">{job.reported_problem}</Text> : null}
          {booking.notes ? (
            <View accessible accessibilityLabel={`Office note: ${booking.notes}`} style={[styles.note, { gap: space.sm }]}>
              <StickyNote size={size.icon.xs} color={colors.hero.inkMuted} />
              <Text variant="label" color="heroInkMuted" style={styles.fill}>
                {booking.notes}
              </Text>
            </View>
          ) : null}
        </View>
      ) : null}
      {started ? (
        <View style={[styles.done, { gap: space.md }]}>
          <ProgressRing done={done} total={total} size="small" onHero />
          <Text variant="label" color="heroInk">{`${done} of ${total} done`}</Text>
        </View>
      ) : null}
      {!job.downloaded ? (
        <Text variant="caption" color="heroInkMuted">
          Not on this phone yet
        </Text>
      ) : null}
      <View style={[styles.actions, { gap: space.md }]}>
        <Button
          testID="today-start"
          variant="hero"
          label={started ? 'Continue survey' : 'Start survey'}
          onPress={() => onOpen(job)}
          style={styles.fill}
        />
        {address ? (
          <IconButton
            testID="today-navigate"
            variant="hero"
            icon={Navigation}
            label="Navigate"
            onPress={() => navigate(address)}
          />
        ) : null}
      </View>
    </Card>
  )
}

const styles = StyleSheet.create({
  // Faint enough to sit under the text without costing contrast
  watermark: { position: 'absolute', opacity: 0.06 },
  spread: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' },
  chips: { flexDirection: 'row', flexWrap: 'wrap' },
  time: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', flexWrap: 'wrap' },
  relative: { marginLeft: 'auto' },
  note: { flexDirection: 'row', alignItems: 'flex-start' },
  done: { flexDirection: 'row', alignItems: 'center' },
  actions: { flexDirection: 'row', alignItems: 'center' },
  fill: { flex: 1 },
})
