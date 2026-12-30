import { describeWorks, worksView, type CaptureRoom, type CaptureV2, type WorksLine } from '@core'
import { StyleSheet, View } from 'react-native'
import { formatNumber } from '@/components/capture/format'
import { RoomPlan } from '@/components/room/RoomPlan'
import { Card, IssueBadge, Numeral, Text } from '@/components/ui'
import { useTheme } from '@/theme'

function Lines({ lines }: { lines: WorksLine[] }) {
  const { colors, space } = useTheme()
  return lines.map((line) => (
    <View
      key={line.itemId}
      style={{
        gap: space.xxs,
        paddingTop: space.md,
        borderTopWidth: StyleSheet.hairlineWidth,
        borderTopColor: colors.separator,
      }}
    >
      <Text variant="bodyStrong">{line.label}</Text>
      {line.detail ? (
        <Text variant="label" color="inkMuted">
          {line.detail}
        </Text>
      ) : null}
      {line.suggested ? (
        <Text variant="caption" color="amber">
          Suggested figure not counted
        </Text>
      ) : null}
    </View>
  ))
}

function RoomCard({ room, lines, treated }: { room: CaptureRoom; lines: WorksLine[]; treated: string[] }) {
  const { space, size } = useTheme()
  const { length_m, width_m } = room.shape
  return (
    <Card testID={`quote-${room.id}`} style={{ gap: space.md }}>
      <View style={[styles.row, { gap: space.md }]}>
        <RoomPlan room={room} thumbnail thumbSize={size.key} treated={treated} />
        <View style={[styles.fill, { gap: space.xs }]}>
          <Text variant="heading">{room.name}</Text>
          <View style={[styles.wrap, { gap: space.sm }]}>
            {length_m && width_m ? (
              <Numeral value={formatNumber(length_m * width_m)} unit="m²" size="small" roll={false} />
            ) : null}
            {room.issues.map((issue) => (
              <IssueBadge key={issue} issue={issue} />
            ))}
          </View>
        </View>
      </View>
      {lines.length ? (
        <Lines lines={lines} />
      ) : (
        <Text variant="label" color="inkMuted">
          No work in this room
        </Text>
      )}
    </Card>
  )
}

/** The work the office will price, in words: rooms first, the whole property last. */
export function QuoteList({ capture, title }: { capture: CaptureV2; title: string }) {
  const { space } = useTheme()
  const groups = describeWorks(capture)
  const whole = groups.find((g) => !g.roomId)
  return (
    <View testID="quote-list" style={{ gap: space.md }}>
      <Text variant="heading" accessibilityRole="header">
        {title}
      </Text>
      {!groups.length ? (
        <Card>
          <Text color="inkMuted">Nothing to quote yet</Text>
        </Card>
      ) : (
        <>
          {capture.rooms.map((room) => (
            <RoomCard
              key={room.id}
              room={room}
              lines={groups.find((g) => g.roomId === room.id)?.lines ?? []}
              treated={worksView(capture, room.id).flatMap((v) => (v.active ? v.wallIds : []))}
            />
          ))}
          {whole ? (
            <Card testID="quote-whole" style={{ gap: space.md }}>
              <Text variant="heading">{whole.title}</Text>
              <Lines lines={whole.lines} />
            </Card>
          ) : null}
        </>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' },
  fill: { flex: 1 },
})
