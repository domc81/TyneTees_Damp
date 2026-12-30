import type { CaptureRoom } from '@core'
import { Redirect, router, useLocalSearchParams } from 'expo-router'
import { Pencil } from 'lucide-react-native'
import { useMemo, useState } from 'react'
import { Pressable, StyleSheet } from 'react-native'
import { NotesField, NumberField, PhotoStrip } from '@/components/capture'
import { PlanCard } from '@/components/room/Dimensions'
import { FindingsSheet, IssueTiles, openIssue } from '@/components/room/Issues'
import { floorLabel, ISSUES, PHOTO_CATEGORY } from '@/components/room/model'
import { AddRoomSheet, EditRoomSheet } from '@/components/room/RoomSheets'
import { useRoom } from '@/components/room/useRoom'
import { WallSheet } from '@/components/room/WallSheet'
import { SyncStatus } from '@/components/survey/SyncStatus'
import { PendingRow, TalkButton, TalkProvider, TalkTray } from '@/components/talk'
import { Button, haptics, Screen, SkeletonCard, Text, useToast } from '@/components/ui'
import { useSurvey } from '@/lib/app'
import { useTheme, type IssueKey } from '@/theme'

// These show with their issue; every other photo of the room shows here, whatever it is filed as
const EVIDENCE = Object.values(PHOTO_CATEGORY)

export default function RoomScreen() {
  const params = useLocalSearchParams<Params>()
  const { readOnly } = useSurvey(params.id)
  if (readOnly) return <Redirect href={{ pathname: '/survey/[id]/sent', params: { id: params.id } }} />
  // Keyed so sheets never carry over to the next room
  return <Room key={params.roomId} {...params} />
}

/** `wall` and `issue` open that sheet on arrival, for links from elsewhere. */
type Params = { id: string; roomId: string; wall?: string; issue?: string }

function Room({ id, roomId, wall, issue: linked }: Params) {
  const { capture, room, photos, loading, edit, save } = useRoom(id, roomId)
  const { colors, size } = useTheme()
  const toast = useToast()
  const [wallId, setWallId] = useState(wall)
  const [issue, setIssue] = useState<IssueKey | undefined>(() => ISSUES.find((i) => i.key === linked)?.key)
  const [details, setDetails] = useState(false)
  const [adding, setAdding] = useState(false)
  const list = { pathname: '/survey/[id]/[stage]', params: { id, stage: 'rooms' } } as const

  const headerRight = useMemo(
    () => (
      <Pressable
        testID="room-menu"
        accessibilityRole="button"
        accessibilityLabel="Rename, change floor or delete this room"
        onPress={() => {
          haptics.tap()
          setDetails(true)
        }}
        style={[styles.centre, { width: size.targetSm, height: size.targetSm }]}
      >
        <Pencil size={size.icon.lg} color={colors.accentInk} />
      </Pressable>
    ),
    [colors, size]
  )

  if (!capture) {
    return (
      <Screen title="Room">
        {loading ? <SkeletonCard /> : <Text color="inkMuted">This survey is not on this phone yet.</Text>}
      </Screen>
    )
  }
  if (!room) return <Redirect href={list} />

  const index = capture.rooms.findIndex((r) => r.id === roomId)
  const next = capture.rooms[index + 1]
  const openRoom = (to: string) =>
    router.replace({ pathname: '/survey/[id]/room/[roomId]', params: { id, roomId: to } })

  const remove = () => {
    const taken: CaptureRoom = room
    setDetails(false)
    router.dismissTo(list)
    // Photos keep their room id, so putting the room back brings them with it
    const failed = () => toast.show({ message: 'That could not be saved. Please try again.', tone: 'error' })
    save((c) => ({ ...c, rooms: c.rooms.filter((r) => r.id !== roomId) })).then(
      () =>
        toast.show({
          message: `${taken.name} deleted`,
          actionLabel: 'Undo',
          onAction: () =>
            void save((c) => {
              if (c.rooms.some((r) => r.id === roomId)) return c
              const rooms = [...c.rooms]
              rooms.splice(index, 0, taken)
              return { ...c, rooms }
            }).catch(failed),
        }),
      failed
    )
  }

  return (
    <TalkProvider surveyId={id} roomId={roomId} room={room}>
      <Screen
        title={room.name}
        eyebrow={floorLabel(room.floor_level)}
        headerRight={headerRight}
        status={<SyncStatus />}
        headerStatus={<SyncStatus compact />}
        footerLeading={<TalkButton />}
        footerTop={<TalkTray />}
        footer={
          <>
            {room.issues.length ? (
              <Button
                label="Next: Works"
                onPress={() => router.push({ pathname: '/survey/[id]/works/[roomId]', params: { id, roomId } })}
                testID="room-works"
              />
            ) : (
              <Button label="Done with this room" onPress={() => router.dismissTo(list)} testID="room-done" />
            )}
            {next ? (
              <Button label="Next room" variant="quiet" size={48} onPress={() => openRoom(next.id)} testID="next-room" />
            ) : (
              <Button label="Add another room" variant="quiet" size={48} onPress={() => setAdding(true)} testID="another-room" />
            )}
          </>
        }
      >
        <PendingRow />
        <PlanCard room={room} edit={edit} selected={wallId} onWall={setWallId} />
        <IssueTiles
          room={room}
          onOpen={(key) => {
            openIssue(edit, key)
            setIssue(key)
          }}
        />
        <PhotoStrip
          testID="room-photos"
          title="Room photos"
          surveyId={id}
          target={{ step: 'room_inspection', room_id: room.id, category: 'room_overview' }}
          photos={photos.filter((p) => p.room_id === room.id && !EVIDENCE.includes(p.category))}
        />
        <NumberField
          testID="humidity"
          meter={id}
          label="Humidity"
          unit="%"
          value={room.rh_reading}
          decimals={1}
          min={0}
          max={100}
          onChange={(v) => edit((r) => ({ ...r, rh_reading: v }))}
        />
        <NotesField
          testID="room-notes"
          label="Notes"
          placeholder="Anything worth remembering about this room"
          value={room.notes ?? ''}
          onChange={(notes) => edit((r) => ({ ...r, notes }))}
          voice={{ surveyId: id, target: { kind: 'room', roomId: room.id } }}
        />
        <WallSheet surveyId={id} room={room} wallId={wallId} onClose={() => setWallId(undefined)} edit={edit} />
        <FindingsSheet
          surveyId={id}
          room={room}
          photos={photos}
          issue={issue}
          edit={edit}
          onClose={() => setIssue(undefined)}
        />
        <EditRoomSheet
          room={room}
          visible={details}
          onClose={() => setDetails(false)}
          onChange={(change) => edit((r) => ({ ...r, ...change }))}
          onDelete={remove}
        />
        <AddRoomSheet surveyId={id} visible={adding} onClose={() => setAdding(false)} onAdded={openRoom} />
      </Screen>
    </TalkProvider>
  )
}

const styles = StyleSheet.create({ centre: { alignItems: 'center', justifyContent: 'center' } })
