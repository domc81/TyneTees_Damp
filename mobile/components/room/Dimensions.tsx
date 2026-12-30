// The plan, the three measurements and every wall as a row.
import { addWall, restoreSide, setRoomShape, wallIssues, wallSide, type CaptureRoom, type RoomShape, type WallSide } from '@core'
import { randomUUID } from 'expo-crypto'
import { Plus } from 'lucide-react-native'
import { useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { Button, Card, IssueBadge, ListRow, Numeral, NumberPad, PressableScale, Text } from '@/components/ui'
import { useTheme } from '@/theme'
import { formatNumber, wallSpoken } from './model'
import { RoomPlan } from './RoomPlan'
import type { EditRoom } from './useRoom'

const DIMENSIONS = [
  { key: 'length_m', label: 'Length', min: 0.1, max: 50, sides: ['front', 'rear'] },
  { key: 'width_m', label: 'Width', min: 0.1, max: 50, sides: ['right', 'left'] },
  { key: 'height_m', label: 'Height', min: 0.5, max: 10, sides: [] },
] as const

type Key = (typeof DIMENSIONS)[number]['key']

type Props = { room: CaptureRoom; edit: EditRoom; selected?: string; onWall: (id: string) => void }

export function PlanCard({ room, edit, selected, onWall }: Props) {
  const { colors, radius, space, size, gap } = useTheme()
  const [pad, setPad] = useState<{ key: Key; chain: boolean }>()
  const [extra, setExtra] = useState(false)
  const current = DIMENSIONS.find((d) => d.key === pad?.key)
  const measured = !!(room.shape.length_m && room.shape.width_m)
  const next = pad?.chain ? DIMENSIONS[DIMENSIONS.findIndex((d) => d.key === pad.key) + 1] : undefined

  const set = (key: Key, value: number | undefined) =>
    edit((r) => setRoomShape(r, { ...r.shape, [key]: value } as RoomShape, randomUUID))

  return (
    <View style={{ gap: gap.row }}>
      <RoomPlan
        room={room}
        selected={selected}
        highlight={current ? ([...current.sides] as WallSide[]) : undefined}
        onWall={onWall}
        onRestore={(side) => edit((r) => restoreSide(r, side, randomUUID))}
      >
        {!measured && !room.walls.length ? (
          <Button
            label="Measure this room"
            variant="secondary"
            size={48}
            testID="measure-room"
            onPress={() => setPad({ key: 'length_m', chain: true })}
          />
        ) : null}
      </RoomPlan>

      <View style={[styles.row, { gap: gap.row }]}>
        {DIMENSIONS.map(({ key, label }) => {
          const value = room.shape[key]
          return (
            <PressableScale
              key={key}
              testID={`dim-${key}`}
              accessibilityRole="button"
              accessibilityLabel={`${label}, ${value ? `${formatNumber(value)} metres` : 'not measured'}`}
              kind="tile"
              haptic="tap"
              onPress={() => setPad({ key, chain: false })}
              style={(pressed) => [
                styles.grow,
                styles.centre,
                {
                  minHeight: size.key,
                  borderRadius: radius.lg,
                  padding: space.sm,
                  borderWidth: size.hairline,
                  borderColor: colors.hairline,
                  backgroundColor: pressed ? colors.accentSoft : colors.surface,
                },
              ]}
            >
              <Text variant="caption" color="inkMuted">
                {label}
              </Text>
              {value ? (
                <Numeral value={formatNumber(value)} unit="m" />
              ) : (
                <Text variant="numeral" color="inkMuted">
                  –
                </Text>
              )}
            </PressableScale>
          )
        })}
      </View>

      {room.walls.length ? (
        <Card padding="none" style={{ gap: 0 }}>
          {room.walls.map((stored, index) => {
            const wall = { ...stored, affected: wallIssues(room, stored) }
            const side = wallSide(room, index)
            const n = wall.readings.length
            const spoken = wallSpoken(wall, side)
            return (
              <ListRow
                key={wall.id}
                // Walls off the four sides are not on the drawing, so this row is their only way in
                testID={side ? `wall-row-${side}` : `plan-extra-${wall.id}`}
                title={wall.label}
                subtitle={n ? `${n} ${n === 1 ? 'reading' : 'readings'}` : undefined}
                accessibilityLabel={side ? `Open ${spoken}` : spoken}
                divider={index < room.walls.length - 1}
                onPress={() => onWall(wall.id)}
                trailing={
                  <View style={[styles.row, { gap: space.xs }]}>
                    {wall.affected.map((issue) => (
                      <IssueBadge key={issue} issue={issue} />
                    ))}
                    <Numeral value={formatNumber(wall.length_m)} unit="m" size="small" />
                  </View>
                }
              />
            )
          })}
        </Card>
      ) : null}

      {measured || room.walls.length ? (
        <Button label="Add a wall" variant="quiet" size={48} icon={Plus} onPress={() => setExtra(true)} testID="add-wall" />
      ) : null}

      <NumberPad
        testID="dim-pad"
        visible={!!pad}
        title={current?.label ?? ''}
        unit="m"
        value={pad ? room.shape[pad.key] : undefined}
        min={current?.min}
        max={current?.max}
        onCommit={(v) => pad && set(pad.key, v)}
        onClose={() => setPad(undefined)}
        onNext={next ? () => setPad({ key: next.key, chain: true }) : undefined}
        nextLabel={next?.label}
      />
      <NumberPad
        testID="wall-pad"
        visible={extra}
        title="Length of the extra wall"
        unit="m"
        min={0.1}
        max={50}
        onCommit={(v) => v !== undefined && edit((r) => addWall(r, { length_m: v }, randomUUID))}
        onClose={() => setExtra(false)}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  centre: { alignItems: 'center', justifyContent: 'center' },
  grow: { flex: 1 },
})
