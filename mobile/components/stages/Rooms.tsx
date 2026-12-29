import type { CaptureRoom } from '@core'
import { router } from 'expo-router'
import { ChevronRight, Plus } from 'lucide-react-native'
import { useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { issueInfo, floorLabel, sizeText } from '@/components/room/model'
import { RoomPlan } from '@/components/room/RoomPlan'
import { AddRoomSheet } from '@/components/room/RoomSheets'
import { SyncStatus } from '@/components/survey/SyncStatus'
import { Button, Card, Screen, SkeletonCard, Text } from '@/components/ui'
import { useSurvey } from '@/lib/app'
import type { Stage } from '@/lib/stages'
import { useTheme } from '@/theme'

function leftText(room: CaptureRoom, stage: Stage | undefined): string {
  const mine = stage?.outstanding.filter((c) => c.roomId === room.id) ?? []
  if (!mine.length) return room.issues?.length ? 'Nothing outstanding' : 'No problems marked'
  const first = mine[0].message.replace(`${room.name}: `, '')
  const sentence = first.charAt(0).toUpperCase() + first.slice(1)
  return mine.length > 1 ? `${sentence} And ${mine.length - 1} more.` : sentence
}

export function Rooms({ id }: { id: string }) {
  const { capture, stages, loading } = useSurvey(id)
  const { colors, radius, space, size } = useTheme()
  const [adding, setAdding] = useState(false)
  const stage = stages.find((s) => s.id === 'rooms')
  const open = (roomId: string) => router.push({ pathname: '/survey/[id]/room/[roomId]', params: { id, roomId } })

  return (
    <Screen
      title="Rooms"
      footer={capture ? <Button label="Add a room" icon={Plus} onPress={() => setAdding(true)} testID="add-room-open" /> : null}
    >
      <SyncStatus />
      {!capture ? (
        loading ? <SkeletonCard /> : <Text color="inkMuted">This survey is not on this phone yet.</Text>
      ) : !capture.rooms.length ? (
        <Text color="inkMuted">Add the first room you want to look at.</Text>
      ) : (
        capture.rooms.map((room) => {
          const facts = `${floorLabel(room.floor_level)} · ${sizeText(room)}`
          const left = leftText(room, stage)
          return (
            <Card
              key={room.id}
              testID={`room-card-${room.id}`}
              onPress={() => open(room.id)}
              accessibilityLabel={[room.name, facts, ...room.issues.map((i) => issueInfo(i).label), left].join(', ')}
            >
              <View style={[styles.row, { gap: space.lg }]}>
                <RoomPlan room={room} thumbnail />
                <View style={[styles.grow, { gap: space.xs }]}>
                  <Text variant="heading">{room.name}</Text>
                  <Text variant="label" color="inkMuted">
                    {facts}
                  </Text>
                  {room.issues.length ? (
                    <View style={[styles.wrap, { columnGap: space.md, rowGap: space.xxs }]}>
                      {room.issues.map((issue) => (
                        <View key={issue} style={[styles.row, { gap: space.xs }]}>
                          <View
                            style={{
                              width: space.sm,
                              height: space.sm,
                              borderRadius: radius.pill,
                              backgroundColor: colors.tone[issue].solid,
                            }}
                          />
                          <Text variant="caption">{issueInfo(issue).label}</Text>
                        </View>
                      ))}
                    </View>
                  ) : null}
                  <Text variant="caption" color="inkMuted">
                    {left}
                  </Text>
                </View>
                <ChevronRight size={size.icon.md} color={colors.inkMuted} />
              </View>
            </Card>
          )
        })
      )}
      <AddRoomSheet surveyId={id} visible={adding} onClose={() => setAdding(false)} onAdded={open} />
    </Screen>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap' },
  grow: { flex: 1 },
})
