import { router } from 'expo-router'
import { View, StyleSheet } from 'react-native'
import { AccountButton } from '@/components/Avatar'
import { HeroCard } from '@/components/survey/HeroCard'
import {
  activeBooking,
  clock,
  greeting,
  initials,
  street,
  todayView,
} from '@/components/survey/job'
import { JobRow } from '@/components/survey/JobRow'
import { SyncStatus } from '@/components/survey/SyncStatus'
import { useNow } from '@/components/survey/useNow'
import {
  Button,
  Card,
  EmptyState,
  HeroSkeleton,
  ListRow,
  Screen,
  SkeletonCard,
  StatStrip,
  Text,
  useMinimumLoading,
} from '@/components/ui'
import { useJobs, useSession, useSyncStatus } from '@/lib/app'
import { dayKey, formatDay, formatTime } from '@/lib/dates'
import type { JobEntry } from '@/lib/repo'
import { useTheme } from '@/theme'

const open = (job: JobEntry) => router.push({ pathname: '/survey/[id]', params: { id: job.id } })

// More cards than this and they lose their shadows
const SHADOWED = 3

export default function Today() {
  const { jobs, loading, refreshing, lastSyncedAt, error, refresh } = useJobs()
  const { state } = useSyncStatus()
  const { profile } = useSession()
  const { space, gap } = useTheme()
  const now = useNow()
  const waiting = useMinimumLoading(loading && !jobs.length)
  const view = todayView(jobs, now)
  const name = profile?.display_name ?? ''
  const failedFirst = !!error && !jobs.length && lastSyncedAt === null
  const surveys = view.later.length + view.completed.length + (view.hero ? 1 : 0)
  const next = view.hero ? clock(activeBooking(view.hero)!.start_time) : null
  const flat = view.later.length + view.completed.length + view.tomorrow.length > SHADOWED

  const header = (
    <View style={{ gap: space.xxl }}>
      <View style={[styles.greeting, { gap: space.md }]}>
        <View style={styles.fill}>
          <Text variant="label" color="inkMuted">
            {greeting(now)}
          </Text>
          <Text variant="title" accessibilityRole="header">
            {name.split(/\s+/)[0]}
          </Text>
        </View>
        <AccountButton initials={initials(name)} />
      </View>
      <View style={{ gap: space.sm }}>
        <Text variant="overline" color="accentInk">
          {formatDay(dayKey(now))}
        </Text>
        {waiting || failedFirst ? null : (
          <StatStrip
            items={[
              { value: surveys, caption: surveys === 1 ? 'Survey' : 'Surveys', testID: 'stat-surveys' },
              { value: view.completed.length, caption: 'Done', testID: 'stat-done' },
              { value: next?.value ?? '–', unit: next?.unit, caption: 'Next', testID: 'stat-next' },
            ]}
          />
        )}
      </View>
    </View>
  )

  const cards = (title: string, list: JobEntry[]) =>
    list.length ? (
      <View style={{ gap: gap.row }}>
        <Text variant="overline" color="inkSubtle" accessibilityRole="header">
          {title}
        </Text>
        {list.map((job) => {
          const start = activeBooking(job)!.start_time
          const { value, unit } = clock(start)
          return (
            <JobRow
              key={job.id}
              job={job}
              when={{ top: value, bottom: unit }}
              spoken={{ before: formatTime(start), after: [street(job), job.reported_problem] }}
              flat={flat}
              onPress={open}
            />
          )
        })}
      </View>
    ) : null

  const content = () => {
    if (waiting) {
      return (
        <>
          <HeroSkeleton />
          <SkeletonCard />
        </>
      )
    }
    if (failedFirst) {
      const offline = state === 'offline'
      return (
        <EmptyState
          variant={offline ? 'offline' : 'error'}
          title={offline ? 'No signal' : 'Your surveys could not be fetched'}
          message={offline ? 'Connect once to copy your surveys to this phone.' : error}
          action={{ label: 'Try again', onPress: () => void refresh() }}
        />
      )
    }
    return (
      <>
        {error && state !== 'offline' ? (
          <Text variant="label" color="inkMuted">
            Could not refresh. Showing what is saved on this phone.
          </Text>
        ) : null}
        {view.hero ? <HeroCard job={view.hero} now={now} onOpen={open} /> : null}
        {view.emptyToday ? (
          <EmptyState
            variant="clear"
            bridge
            title="Nothing booked today"
            message={view.nextDay ? `Next booking: ${formatDay(view.nextDay)}` : undefined}
          />
        ) : null}
        {cards('Later today', view.later)}
        {cards('Completed today', view.completed)}
        {cards('Tomorrow', view.tomorrow)}
        {view.emptyToday ? (
          <Button testID="today-all" label="All surveys" variant="outline" onPress={() => router.push('/surveys')} />
        ) : (
          <Card padding="none">
            <ListRow
              testID="today-all"
              title="All surveys"
              accessibilityLabel={`All surveys, ${jobs.length}`}
              value={String(jobs.length)}
              onPress={() => router.push('/surveys')}
            />
          </Card>
        )}
      </>
    )
  }

  return (
    <Screen
      testID="today-screen"
      title="Today"
      titleContent={header}
      status={<SyncStatus />}
      headerStatus={<SyncStatus compact />}
      refreshing={refreshing}
      onRefresh={() => void refresh()}
    >
      {content()}
    </Screen>
  )
}

const styles = StyleSheet.create({
  greeting: { flexDirection: 'row', alignItems: 'center' },
  fill: { flex: 1 },
})
