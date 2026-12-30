import type { CaptureRoom, FieldView, ItemView } from '@core'
import { router } from 'expo-router'
import { ChevronDown, ChevronUp, Ruler } from 'lucide-react-native'
import { useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { wallName } from '@/components/room/model'
import { RoomPlan } from '@/components/room/RoomPlan'
import { Button, Chip, haptics, Text } from '@/components/ui'
import { useTheme } from '@/theme'
import { FieldControl } from './FieldControl'
import type { WorkActions } from './useWorkActions'

export type BodyProps = {
  view: ItemView
  actions: WorkActions
  surveyId: string
  room?: CaptureRoom
  /** A field a link asked for */
  focusField?: string
}

const optional = ({ field }: FieldView) => !field.required && !field.derive

/** Everything under a piece of work that is on: its walls and its figures. */
export function WorkBody({ view, actions, surveyId, room, focusField }: BodyProps) {
  const { item, fields, wallIds, suggestedWallIds } = view
  const { space, gap, size, colors } = useTheme()
  const main = fields.filter((f) => !optional(f))
  const rare = fields.filter(optional)
  const [opened, setOpened] = useState(() => rare.some((f) => f.field.field === focusField))
  // With nothing else to show, hiding the only fields behind a button helps nobody
  const disclose = main.length > 0 && rare.length > 0
  const open = !disclose || opened || rare.some((f) => f.state !== 'empty')
  const suggestions = fields.filter((f) => f.state === 'suggested').map((f) => f.field.field)
  const picks = !!room && item.scope === 'walls' && !item.companionOf
  const measured = !!room?.shape.length_m && !!room?.shape.width_m
  const needsSize = !!room && !measured && (picks || fields.some((f) => f.field.derive))

  const flip = (wallId: string) =>
    actions.walls(item.id, wallIds.includes(wallId) ? wallIds.filter((w) => w !== wallId) : [...wallIds, wallId])

  const field = (f: FieldView) => <FieldControl key={f.field.field} itemId={item.id} view={f} actions={actions} />

  return (
    <View style={{ gap: gap.group }}>
      {item.companionOf ? (
        <Text variant="caption" color="inkMuted">
          Goes with the walls chosen for the treatment above.
        </Text>
      ) : null}
      {needsSize ? (
        <View style={{ gap: space.sm }}>
          <Text variant="label" color="inkMuted">
            Measure the room first and these figures fill themselves.
          </Text>
          <Button
            label="Measure the room"
            icon={Ruler}
            variant="outline"
            size={48}
            testID={`measure-${item.id}`}
            onPress={() =>
              router.dismissTo({ pathname: '/survey/[id]/room/[roomId]', params: { id: surveyId, roomId: room.id } })
            }
          />
        </View>
      ) : null}
      {picks && room.walls.length ? (
        <View style={{ gap: space.md }}>
          <Text variant="label">{wallIds.length ? 'Walls for this work' : 'Tap the walls for this work'}</Text>
          {suggestedWallIds.length ? (
            <Button
              label={
                suggestedWallIds.length === 1
                  ? `Use the damp wall: ${wallName(room.walls.find((w) => w.id === suggestedWallIds[0])!)}`
                  : `Use the ${suggestedWallIds.length} damp walls`
              }
              variant="secondary"
              size={48}
              testID={`use-walls-${item.id}`}
              onPress={() => actions.walls(item.id, suggestedWallIds)}
            />
          ) : null}
          {measured ? (
            <RoomPlan room={room} pick={{ chosen: wallIds, issue: item.issue, testID: `walls-${item.id}` }} onWall={flip} />
          ) : null}
          <View style={[styles.wrap, { gap: gap.row }]}>
            {room.walls.map((wall) => (
              <Chip
                key={wall.id}
                testID={`wall-chip-${item.id}-${wall.id}`}
                label={wallName(wall)}
                role="checkbox"
                tone={item.issue === 'property' ? undefined : item.issue}
                selected={wallIds.includes(wall.id)}
                onPress={() => flip(wall.id)}
              />
            ))}
          </View>
        </View>
      ) : null}
      {main.map(field)}
      {suggestions.length > 1 ? (
        <Button
          label="Accept all"
          variant="secondary"
          size={48}
          testID={`accept-all-${item.id}`}
          onPress={() => actions.accept(item.id, suggestions)}
        />
      ) : null}
      {disclose ? (
        <Pressable
          testID={`more-${item.id}`}
          accessibilityRole="button"
          accessibilityLabel={`More for ${item.label}`}
          accessibilityState={{ expanded: open }}
          onPress={() => {
            haptics.tap()
            setOpened(!open)
          }}
          style={[styles.more, { minHeight: size.targetSm, gap: space.xs }]}
        >
          <Text variant="label" color="accentInk">
            More for this work
          </Text>
          {open ? (
            <ChevronUp size={size.icon.chevron} color={colors.accentInk} />
          ) : (
            <ChevronDown size={size.icon.chevron} color={colors.accentInk} />
          )}
        </Pressable>
      ) : null}
      {open ? rare.map(field) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap' },
  more: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start' },
})
