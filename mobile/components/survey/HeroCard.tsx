import { Navigation } from 'lucide-react-native'
import { Pressable, StyleSheet, View } from 'react-native'
import { Button, Card, haptics, ProgressBar, Text } from '@/components/ui'
import { useSurvey } from '@/lib/app'
import { formatTime } from '@/lib/dates'
import type { JobEntry } from '@/lib/repo'
import { progress } from '@/lib/stages'
import { useTheme } from '@/theme'
import { activeBooking, displayName, fullAddress, locality, street } from './job'
import { useOpenLink } from './useOpenLink'

/** The next survey of the day: the one thing Today is for. */
export function HeroCard({ job, onOpen }: { job: JobEntry; onOpen: (job: JobEntry) => void }) {
  const { colors, radius, space, size } = useTheme()
  const { stages, downloaded } = useSurvey(job.id)
  const { navigate } = useOpenLink()
  const booking = activeBooking(job)!
  const started = downloaded && stages.some((s) => s.state !== 'todo')
  const { done, total } = progress(stages)
  const address = fullAddress(job)

  return (
    <Card testID="today-hero" style={{ gap: space.lg }}>
      <Text variant="numeralDisplay">{formatTime(booking.start_time)}</Text>
      <View style={{ gap: space.xs }}>
        <Text variant="heading">{displayName(job)}</Text>
        {street(job) ? <Text color="inkMuted">{street(job)}</Text> : null}
        {locality(job) ? <Text color="inkMuted">{locality(job)}</Text> : null}
      </View>
      {job.reported_problem ? <Text>{job.reported_problem}</Text> : null}
      {booking.notes ? (
        <View style={{ gap: space.xxs }}>
          <Text variant="caption" color="inkMuted">
            Office note
          </Text>
          <Text variant="label" color="inkMuted">
            {booking.notes}
          </Text>
        </View>
      ) : null}
      {started ? (
        <View style={{ gap: space.sm }}>
          <ProgressBar value={done / total} accessibilityLabel={`${done} of ${total} done`} />
          <Text variant="caption" color="inkMuted">{`${done} of ${total} done`}</Text>
        </View>
      ) : null}
      {!job.downloaded ? (
        <Text variant="caption" color="inkMuted">
          Not on this phone yet
        </Text>
      ) : null}
      <View style={[styles.actions, { gap: space.sm }]}>
        <Button
          testID="today-start"
          label={started ? 'Continue survey' : 'Start survey'}
          onPress={() => onOpen(job)}
          style={[styles.primary, { paddingHorizontal: space.sm }]}
        />
        {address ? (
          <Pressable
            testID="today-navigate"
            accessibilityRole="button"
            accessibilityLabel="Navigate"
            onPress={() => {
              haptics.tap()
              navigate(address)
            }}
            style={({ pressed }) => [
              styles.navigate,
              {
                minWidth: size.key + space.lg,
                minHeight: size.target,
                padding: space.xs,
                borderRadius: radius.lg,
                backgroundColor: pressed ? colors.sunken : colors.accentSoft,
              },
            ]}
          >
            <Navigation size={size.icon.md} color={colors.accentInk} />
            <Text variant="caption" color="accentInk">
              Navigate
            </Text>
          </Pressable>
        ) : null}
      </View>
    </Card>
  )
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row' },
  primary: { flex: 1 },
  navigate: { alignItems: 'center', justifyContent: 'center' },
})
