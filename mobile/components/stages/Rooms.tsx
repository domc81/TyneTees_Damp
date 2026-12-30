import { worksView, type CaptureRoom } from '@core'
import { router } from 'expo-router'
import { ChevronRight, Plus } from 'lucide-react-native'
import { useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { floorLabel, formatNumber, issueInfo, sizeText } from '@/components/room/model'
import { RoomPlan } from '@/components/room/RoomPlan'
import { AddRoomSheet } from '@/components/room/RoomSheets'
import { stageFrame } from '@/components/stages/stageFrame'
import { Button, Card, EmptyState, IssueBadge, Numeral, PressableScale, Screen, SkeletonCard, Text } from '@/components/ui'
import { useSurvey } from '@/lib/app'
import type { Stage } from '@/lib/stages'
import { useTheme } from '@/theme'

/** More shadows than this on one screen slow a phone down; the rest get the edge alone. */
const SHADOWED = 5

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
  const rooms = capture?.rooms ?? []

  return (
    <Screen
      title="Rooms"
      {...stageFrame(stages, 'rooms')}
      footer={
        !capture ? null : rooms.length ? (
          <Button
            label="Next: Whole property"
            testID="next-whole"
            onPress={() => router.push({ pathname: '/survey/[id]/[stage]', params: { id, stage: 'whole' } })}
          />
        ) : (
          <Button label="Add a room" icon={Plus} onPress={() => setAdding(true)} testID="add-room-open" />
        )
      }
    >
      {!capture ? (
        loading ? <SkeletonCard /> : <Text color="inkMuted">This survey is not on this phone yet.</Text>
      ) : !rooms.length ? (
        <EmptyState variant="clear" icon={Plus} title="Add the first room you want to look at." />
      ) : (
        <>
          {rooms.map((room, i) => {
            const facts = `${floorLabel(room.floor_level)} · ${sizeText(room)}`
            const left = leftText(room, stage)
            const { length_m, width_m } = room.shape
            const area = length_m && width_m ? formatNumber(length_m * width_m) : undefined
            const size_m = area ? `${formatNumber(length_m!)} × ${formatNumber(width_m!)}` : undefined
            const works = worksView(capture, room.id).filter((v) => v.active && !v.followUp).length
            const worksText = works ? `${works} ${works === 1 ? 'work' : 'works'}` : undefined
            return (
              <Card
                key={room.id}
                testID={`room-card-${room.id}`}
                onPress={() => open(room.id)}
                accessibilityLabel={[room.name, facts, ...room.issues.map((x) => issueInfo(x).label), worksText, left]
                  .filter(Boolean)
                  .join(', ')}
                style={i >= SHADOWED ? { boxShadow: 'none' } : undefined}
              >
                <View style={[styles.row, { gap: space.md }]}>
                  <RoomPlan room={room} thumbnail />
                  <View style={[styles.grow, { gap: space.xs }]}>
                    <View style={[styles.spread, { gap: space.sm }]}>
                      <Text variant="heading" style={styles.grow}>
                        {room.name}
                      </Text>
                      {area ? <Numeral value={area} unit="m²" size="small" roll={false} /> : null}
                    </View>
                    <View style={[styles.wrap, styles.baseline, { columnGap: space.sm }]}>
                      <Text variant="label" color="inkMuted">
                        {floorLabel(room.floor_level)} ·
                      </Text>
                      {size_m ? (
                        <Numeral value={size_m} unit="m" size="small" roll={false} />
                      ) : (
                        <Text variant="label" color="inkMuted">
                          {sizeText(room)}
                        </Text>
                      )}
                    </View>
                    <View style={[styles.wrap, styles.centred, { gap: space.sm }]}>
                      {room.issues.map((issue) => (
                        <IssueBadge key={issue} issue={issue} />
                      ))}
                      {worksText ? (
                        <Text variant="caption" color="accentInk" testID={`room-works-${room.id}`}>
                          {worksText}
                        </Text>
                      ) : null}
                      <Text variant="caption" color="inkMuted" style={styles.shrink}>
                        {left}
                      </Text>
                    </View>
                  </View>
                  <ChevronRight size={size.icon.chevron} color={colors.chevron} />
                </View>
              </Card>
            )
          })}
          <PressableScale
            testID="add-room-open"
            accessibilityRole="button"
            accessibilityLabel="Add a room"
            kind="card"
            haptic="tap"
            onPress={() => setAdding(true)}
            style={(pressed) => [
              styles.row,
              styles.centre,
              {
                minHeight: size.row,
                gap: space.sm,
                borderRadius: radius.card,
                borderWidth: size.border,
                borderStyle: 'dashed',
                borderColor: colors.accent,
                backgroundColor: pressed ? colors.sunken : colors.accentSoft,
              },
            ]}
          >
            <Plus size={size.icon.md} color={colors.accentInk} />
            <Text variant="button" color="accentInk">
              Add a room
            </Text>
          </PressableScale>
        </>
      )}
      <AddRoomSheet surveyId={id} visible={adding} onClose={() => setAdding(false)} onAdded={open} />
    </Screen>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap' },
  spread: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  baseline: { alignItems: 'baseline' },
  centred: { alignItems: 'center' },
  centre: { justifyContent: 'center' },
  grow: { flex: 1 },
  shrink: { flexShrink: 1 },
})
