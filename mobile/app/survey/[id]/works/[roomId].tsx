import { worksView, type CaptureRoom } from '@core'
import { Redirect, router, useLocalSearchParams } from 'expo-router'
import { useRef } from 'react'
import { StyleSheet, View, type ScrollView } from 'react-native'
import { useRoom } from '@/components/room/useRoom'
import { SyncStatus } from '@/components/survey/SyncStatus'
import { PendingRow, TalkButton, TalkProvider, TalkTray } from '@/components/talk'
import { Button, EmptyState, ISSUE_META, IssueBadge, Screen, SkeletonCard, Text } from '@/components/ui'
import { useWorkActions } from '@/components/works/useWorkActions'
import { WorkList } from '@/components/works/WorkList'
import { useSurvey } from '@/lib/app'
import { useTheme } from '@/theme'

const GROUPS = { walls: 'Walls', floor: 'Floor', room: 'Room', property: 'Property' }

type Params = { id: string; roomId: string; item?: string; field?: string }

export default function WorksScreen() {
  const params = useLocalSearchParams<Params>()
  const { readOnly } = useSurvey(params.id)
  if (readOnly) return <Redirect href={{ pathname: '/survey/[id]/sent', params: { id: params.id } }} />
  return <Works key={params.roomId} {...params} />
}

function Works({ id, roomId, item, field }: Params) {
  const { capture, room, loading, save } = useRoom(id, roomId)
  const actions = useWorkActions(save, roomId)
  const scrollRef = useRef<ScrollView>(null)
  const { space, gap, size } = useTheme()
  const list = { pathname: '/survey/[id]/[stage]', params: { id, stage: 'rooms' } } as const

  if (!capture) {
    return (
      <Screen title="Works">
        {loading ? <SkeletonCard /> : <Text color="inkMuted">This survey is not on this phone yet.</Text>}
      </Screen>
    )
  }
  if (!room) return <Redirect href={list} />

  const next: CaptureRoom | undefined = capture.rooms[capture.rooms.findIndex((r) => r.id === roomId) + 1]
  const views = worksView(capture, roomId)
  const on = views.filter((v) => v.active && !v.followUp).length
  const openRoom = (to: string) => {
    router.dismissTo(list)
    router.push({ pathname: '/survey/[id]/room/[roomId]', params: { id, roomId: to } })
  }

  return (
    <TalkProvider surveyId={id} roomId={roomId} room={room}>
      <Screen
        title="Works"
        eyebrow={room.name}
        testID="works-screen"
        scrollRef={scrollRef}
        status={<SyncStatus />}
        headerStatus={<SyncStatus compact />}
        footerLeading={<TalkButton />}
        footerTop={<TalkTray />}
        footer={
          !room.issues.length ? (
            <Button
              label="Back to the room"
              testID="works-back"
              onPress={() => router.dismissTo({ pathname: '/survey/[id]/room/[roomId]', params: { id, roomId } })}
            />
          ) : next ? (
            <>
              <Button label="Done with this room" testID="works-done" onPress={() => router.dismissTo(list)} />
              <Button label="Next room" variant="quiet" size={48} testID="works-next-room" onPress={() => openRoom(next.id)} />
            </>
          ) : (
            <Button
              label="Next: Whole property"
              testID="works-whole"
              onPress={() => router.dismissTo({ pathname: '/survey/[id]/[stage]', params: { id, stage: 'whole' } })}
            />
          )
        }
      >
        <PendingRow />
        {!room.issues.length ? (
          <EmptyState variant="clear" icon={ISSUE_META.damp.icon} title="Turn on an issue in the room first." />
        ) : (
          <Text variant="heading" testID="works-summary" accessibilityLiveRegion="polite">
            {on ? `${on} ${on === 1 ? 'piece' : 'pieces'} of work on` : 'Switch on what this room needs'}
          </Text>
        )}
        {room.issues.map((issue) => (
          <View key={issue} style={{ gap: gap.group, paddingTop: gap.section - gap.group }}>
            <View style={[styles.head, { gap: space.sm, minHeight: size.badge }]}>
              <IssueBadge issue={issue} />
              <Text variant="title" accessibilityRole="header" style={styles.grow}>
                {ISSUE_META[issue].name}
              </Text>
            </View>
            <WorkList
              views={views.filter((v) => v.item.issue === issue)}
              actions={actions}
              surveyId={id}
              room={room}
              focus={{ item, field, scrollRef }}
              groupOf={(v) => GROUPS[v.item.scope]}
            />
          </View>
        ))}
      </Screen>
    </TalkProvider>
  )
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center' },
  grow: { flex: 1 },
})
