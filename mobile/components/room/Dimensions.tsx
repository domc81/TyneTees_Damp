// The plan card: the drawing, the three measurements and any extra walls.
import { addWall, restoreSide, setRoomShape, wallIssues, wallSide, type CaptureRoom, type RoomShape } from '@core'
import { randomUUID } from 'expo-crypto'
import { Plus } from 'lucide-react-native'
import { useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import Svg, { Line } from 'react-native-svg'
import { Button, Card, haptics, NumberPad, Text } from '@/components/ui'
import { useTheme } from '@/theme'
import { formatNumber, issueInfo, wallSpoken } from './model'
import { layoutPlan } from './planLayout'
import { RoomPlan } from './RoomPlan'
import type { EditRoom } from './useRoom'

const DIMENSIONS = [
  { key: 'length_m', label: 'Length', min: 0.1, max: 50 },
  { key: 'width_m', label: 'Width', min: 0.1, max: 50 },
  { key: 'height_m', label: 'Height', min: 0.5, max: 10 },
] as const

type Key = (typeof DIMENSIONS)[number]['key']

export function PlanCard({ room, edit, onWall }: { room: CaptureRoom; edit: EditRoom; onWall: (id: string) => void }) {
  const { colors, radius, space, size, gap } = useTheme()
  const [pad, setPad] = useState<{ key: Key; chain: boolean }>()
  const [extra, setExtra] = useState(false)
  const current = DIMENSIONS.find((d) => d.key === pad?.key)
  const measured = !!(room.shape.length_m && room.shape.width_m)
  const next = pad?.chain ? DIMENSIONS[DIMENSIONS.findIndex((d) => d.key === pad.key) + 1] : undefined
  // Extra walls are the ones with no side
  const extras = layoutPlan(room, size.contentMax).extras

  const set = (key: Key, value: number | undefined) =>
    edit((r) => setRoomShape(r, { ...r.shape, [key]: value } as RoomShape, randomUUID))

  return (
    <Card>
      <RoomPlan
        room={room}
        onWall={onWall}
        onRestore={(side) => edit((r) => restoreSide(r, side, randomUUID))}
      >
        {!measured && !room.walls.length ? (
          <Button
            label="Measure this room"
            size={48}
            testID="measure-room"
            onPress={() => setPad({ key: 'length_m', chain: true })}
          />
        ) : null}
      </RoomPlan>

      {extras.map(({ wallId, index, length }) => {
        const wall = { ...room.walls[index], affected: wallIssues(room, room.walls[index]) }
        const colour = wall.affected[0] ? colors.tone[wall.affected[0]].solid : colors.ink
        const drawn = Math.max(size.targetSm, Math.min(length, size.illustration.width / 2))
        return (
          <Pressable
            key={wallId}
            testID={`plan-extra-${wallId}`}
            accessibilityRole="button"
            accessibilityLabel={wallSpoken(wall, wallSide(room, index))}
            onPress={() => {
              haptics.tap()
              onWall(wallId)
            }}
            style={({ pressed }) => [
              styles.row,
              {
                gap: space.md,
                minHeight: size.targetSm,
                borderRadius: radius.md,
                backgroundColor: pressed ? colors.sunken : 'transparent',
              },
            ]}
          >
            <Svg width={drawn} height={space.md}>
              <Line
                x1={space.sm}
                y1={space.md / 2}
                x2={drawn - space.sm}
                y2={space.md / 2}
                stroke={colour}
                strokeWidth={space.sm}
                strokeLinecap="round"
              />
            </Svg>
            <Text variant="label" style={styles.grow}>
              {[wall.label, `${formatNumber(wall.length_m)} m`, ...wall.affected.map((i) => issueInfo(i).label)].join(' · ')}
            </Text>
          </Pressable>
        )
      })}

      <View style={[styles.row, { gap: gap.row }]}>
        {DIMENSIONS.map(({ key, label }) => {
          const value = room.shape[key]
          return (
            <Pressable
              key={key}
              testID={`dim-${key}`}
              accessibilityRole="button"
              accessibilityLabel={`${label}, ${value ? `${formatNumber(value)} metres` : 'not measured'}`}
              onPress={() => {
                haptics.tap()
                setPad({ key, chain: false })
              }}
              style={({ pressed }) => [
                styles.grow,
                {
                  minHeight: size.key,
                  borderRadius: radius.lg,
                  padding: space.sm,
                  alignItems: 'center',
                  backgroundColor: pressed ? colors.accentSoft : colors.sunken,
                },
              ]}
            >
              <Text variant="caption" color="inkMuted">
                {label}
              </Text>
              <Text variant="numeral" color={value ? 'ink' : 'inkMuted'} numberOfLines={1} adjustsFontSizeToFit>
                {value ? `${formatNumber(value)} m` : '–'}
              </Text>
            </Pressable>
          )
        })}
      </View>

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
    </Card>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  grow: { flex: 1 },
})
