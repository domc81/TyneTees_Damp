import { router } from 'expo-router'
import { useMemo } from 'react'
import { AccountButton } from '@/components/Avatar'
import { Group } from '@/components/survey/Group'
import { HeroCard } from '@/components/survey/HeroCard'
import { activeBooking, displayName, initials, street, todayView } from '@/components/survey/job'
import { JobRow } from '@/components/survey/JobRow'
import { SyncStatus } from '@/components/survey/SyncStatus'
import { useNow } from '@/components/survey/useNow'
import { EmptyState, ListRow, Screen, SkeletonCard, Text } from '@/components/ui'
import { useJobs, useSession, useSyncStatus } from '@/lib/app'
import { dayKey, formatDay, formatTime } from '@/lib/dates'
import type { JobEntry } from '@/lib/repo'

const open = (job: JobEntry) => router.push({ pathname: '/survey/[id]', params: { id: job.id } })

export default function Today() {
  const { jobs, loading, refreshing, lastSyncedAt, error, refresh } = useJobs()
  const { state } = useSyncStatus()
  const { profile } = useSession()
  const now = useNow()
  const view = todayView(jobs, now)
  const name = profile?.display_name ?? ''
  const account = useMemo(() => <AccountButton initials={initials(name)} />, [name])
  const failedFirst = !!error && !jobs.length && lastSyncedAt === null

  const row = (job: JobEntry, done = false) => (
    <JobRow
      key={job.id}
      job={job}
      time={formatTime(activeBooking(job)!.start_time)}
      title={displayName(job)}
      lines={done ? [street(job)] : [street(job), job.reported_problem]}
      state={done ? (job.waiting ? 'Waiting to send' : 'Sent') : null}
      done={done}
      onPress={open}
    />
  )

  const content = () => {
    if (loading && !jobs.length) return <SkeletonCard />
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
        {view.hero ? <HeroCard job={view.hero} onOpen={open} /> : null}
        {view.emptyToday ? (
          <EmptyState
            variant="clear"
            title="Nothing booked today"
            message={view.nextDay ? `Next booking: ${formatDay(view.nextDay)}` : undefined}
          />
        ) : null}
        {view.later.length ? <Group title="Later today">{view.later.map((j) => row(j))}</Group> : null}
        {view.completed.length ? (
          <Group title="Completed today">{view.completed.map((j) => row(j, true))}</Group>
        ) : null}
        {view.tomorrow.length ? <Group title="Tomorrow">{view.tomorrow.map((j) => row(j))}</Group> : null}
        <Group>
          <ListRow
            testID="today-all"
            title="All surveys"
            trailing={<Text color="inkMuted">{jobs.length}</Text>}
            onPress={() => router.push('/surveys')}
          />
        </Group>
      </>
    )
  }

  return (
    <Screen
      testID="today-screen"
      title="Today"
      eyebrow={formatDay(dayKey(now))}
      headerRight={account}
      refreshing={refreshing}
      onRefresh={() => void refresh()}
    >
      <SyncStatus />
      {content()}
    </Screen>
  )
}
