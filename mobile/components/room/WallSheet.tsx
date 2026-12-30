// Everything about one wall: what affects it, the meter readings, then the detail.
import { updateWall, wallIssues, wallSide, type CaptureReading, type CaptureRoom, type CaptureWall } from '@core'
import { ChevronDown, ChevronUp, Trash2 } from 'lucide-react-native'
import { useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { Field, NumberField, Stepper, useDraft } from '@/components/capture'
import { MeterCamera } from '@/components/meter/MeterCamera'
import { TextField } from '@/components/TextField'
import { Button, Chip, haptics, NumberPad, Numeral, Sheet, SwitchCard, Text, useToast } from '@/components/ui'
import { useTheme } from '@/theme'
import { changeReadings, setWallIssues, takeWall } from './edits'
import { Elevation } from './Elevation'
import { IssueTile } from './IssueTile'
import { formatNumber, ISSUES, wallName } from './model'
import { RoomPlan } from './RoomPlan'
import type { EditRoom } from './useRoom'

const PRESETS = [0.1, 0.3, 0.5, 1.0, 1.5]
const ASSUMED_HEIGHT = 2.4

type Pad = { height: number } | { index: number }

/** A reading changed by hand is no longer the one that was read for them. */
function retyped(reading: CaptureReading, value: number, source?: 'ai'): CaptureReading {
  if (value === reading.value && !source) return reading
  const next = { ...reading, value, source }
  if (!source) delete next.source
  return next
}

const whereText = (r: CaptureReading) =>
  r.height_m > 0 ? `At ${formatNumber(r.height_m)} m` : r.location || 'Height not recorded'

export function WallSheet(props: {
  surveyId: string
  room: CaptureRoom
  wallId?: string
  onClose: () => void
  edit: EditRoom
}) {
  const { surveyId, room, wallId, onClose, edit } = props
  const index = room.walls.findIndex((w) => w.id === wallId)
  const wall = room.walls[index]
  // Keeps the last wall drawn while the sheet slides away
  const [last, setLast] = useState<{ wall: CaptureWall; name: string }>()
  const name = wall ? wallName(wall, wallSide(room, index)) : ''
  if (wall && (last?.wall !== wall || last.name !== name)) setLast({ wall, name })
  const shown = wall ? { wall, name } : last
  const { colors, radius, space, size } = useTheme()
  return (
    <Sheet
      visible={!!wall}
      onClose={onClose}
      title={shown?.name ?? 'Wall'}
      testID="wall-sheet"
      titleRight={
        shown ? (
          <View style={[styles.row, { gap: space.sm }]}>
            <View
              style={{
                borderRadius: radius.pill,
                borderWidth: size.hairline,
                borderColor: colors.border,
                paddingHorizontal: space.md,
                paddingVertical: space.xxs,
              }}
            >
              <Numeral value={formatNumber(shown.wall.length_m)} unit="m" size="small" />
            </View>
            <RoomPlan room={room} thumbnail thumbSize={size.key} selected={shown.wall.id} />
          </View>
        ) : null
      }
      footer={<Button label="Done" onPress={onClose} testID="wall-done" />}
    >
      {shown ? (
        <Body
          key={shown.wall.id}
          surveyId={surveyId}
          room={room}
          wall={shown.wall}
          edit={edit}
          onClose={onClose}
        />
      ) : null}
    </Sheet>
  )
}

type BodyProps = { surveyId: string; room: CaptureRoom; wall: CaptureWall; edit: EditRoom; onClose: () => void }

function Body({ surveyId, room, wall, edit, onClose }: BodyProps) {
  const { colors, radius, space, size, gap } = useTheme()
  const toast = useToast()
  const [pad, setPad] = useState<Pad>()
  const [adding, setAdding] = useState(false)
  const [removed, setRemoved] = useState<{ reading: CaptureReading; index: number }>()
  const [details, setDetails] = useState(false)
  const id = wall.id
  const marked = wallIssues(room, wall)
  const patch = (change: Partial<CaptureWall>) => edit((r) => updateWall(r, id, change))
  const height = wall.height_m ?? room.shape.height_m
  const drawnHeight = height || ASSUMED_HEIGHT

  const editing = pad && 'index' in pad ? wall.readings[pad.index] : undefined
  const commit = (value: number | undefined, source?: 'ai') => {
    if (!pad) return
    if ('height' in pad) {
      if (value === undefined) return
      const reading: CaptureReading = { height_m: pad.height, value, ...(source && { source }) }
      edit((r) => changeReadings(r, id, (all) => [...all, reading]))
    } else if (value === undefined) remove(pad.index)
    else edit((r) => changeReadings(r, id, (all) => all.map((x, i) => (i === pad.index ? retyped(x, value, source) : x))))
    setAdding(false)
  }
  const remove = (index: number) => {
    setRemoved({ reading: wall.readings[index], index })
    edit((r) => changeReadings(r, id, (all) => all.filter((_, i) => i !== index)))
  }
  // Inside the sheet: a snackbar would be hidden behind it
  const undo = () => {
    if (!removed) return
    const { reading, index } = removed
    edit((r) => changeReadings(r, id, (all) => [...all.slice(0, index), reading, ...all.slice(index)]))
    setRemoved(undefined)
  }

  const removeThisWall = () => {
    const taken = takeWall(room, id)
    onClose()
    edit(taken.remove)
    toast.show({
      message: `${wallName(taken.wall, wallSide(room, room.walls.findIndex((w) => w.id === id)))} removed`,
      actionLabel: 'Undo',
      onAction: () => edit(taken.restore),
    })
  }

  return (
    <>
      <Field label="What affects this wall?">
        <View testID="wall-issues" style={[styles.wrap, { gap: gap.row }]}>
          {ISSUES.map(({ key, label }) => {
            const on = marked.includes(key)
            return (
              <IssueTile
                key={key}
                compact
                issue={key}
                on={on}
                testID={`wall-issues-${key}`}
                accessibilityRole="checkbox"
                accessibilityLabel={label}
                accessibilityState={{ checked: on }}
                onPress={() =>
                  edit((r) => setWallIssues(r, id, on ? marked.filter((i) => i !== key) : [...marked, key]))
                }
              />
            )
          })}
        </View>
      </Field>

      <Field label="Meter readings" help="Tap the wall where the meter touched">
        <Elevation
          height={drawnHeight}
          length={wall.length_m}
          readings={wall.readings}
          issue={marked[0]}
          onPlace={(h) => setPad({ height: h })}
          onEdit={(index) => setPad({ index })}
        />
        {height ? null : (
          <Text variant="caption" color="inkMuted">
            Wall height not measured yet, so it is drawn at {formatNumber(ASSUMED_HEIGHT)} m.
          </Text>
        )}
        {wall.readings.map((reading, i) => (
          <View key={i} style={[styles.row, { gap: space.sm }]}>
            <Pressable
              testID={`reading-${i}`}
              accessibilityRole="button"
              accessibilityLabel={`${whereText(reading)}, ${formatNumber(reading.value)} % WME, change`}
              onPress={() => {
                haptics.tap()
                setPad({ index: i })
              }}
              style={({ pressed }) => [
                styles.row,
                styles.grow,
                {
                  justifyContent: 'space-between',
                  gap: space.md,
                  minHeight: size.targetSm,
                  borderRadius: radius.md,
                  paddingHorizontal: space.md,
                  backgroundColor: pressed ? colors.accentSoft : colors.sunken,
                },
              ]}
            >
              <Text style={styles.grow}>{whereText(reading)}</Text>
              <Numeral value={formatNumber(reading.value)} unit="% WME" size="small" />
            </Pressable>
            <Pressable
              testID={`reading-remove-${i}`}
              accessibilityRole="button"
              accessibilityLabel={`Remove reading ${whereText(reading)}`}
              onPress={() => {
                haptics.tap()
                remove(i)
              }}
              style={[styles.centre, { width: size.targetSm, height: size.targetSm }]}
            >
              <Trash2 size={size.icon.md} color={colors.inkMuted} />
            </Pressable>
          </View>
        ))}
        {removed ? (
          <View style={[styles.row, { gap: space.sm }]}>
            <Text variant="label" color="inkMuted" style={styles.grow}>
              Reading removed
            </Text>
            <Button label="Undo" variant="quiet" size={48} onPress={undo} testID="reading-undo" />
          </View>
        ) : null}
        {adding ? (
          <View style={[styles.wrap, { gap: gap.row }]}>
            {PRESETS.filter((h) => h <= drawnHeight).map((h) => (
              <Chip
                key={h}
                testID={`preset-${h}`}
                label={`${formatNumber(h)} m`}
                selected={false}
                onPress={() => setPad({ height: h })}
              />
            ))}
          </View>
        ) : (
          <Button label="Add a reading" variant="secondary" size={48} onPress={() => setAdding(true)} testID="add-reading" />
        )}
        {wall.readings.length && !marked.includes('damp') ? (
          <Chip
            testID="mark-damp"
            label="Mark this wall as damp?"
            tone="damp"
            selected={false}
            onPress={() => edit((r) => setWallIssues(r, id, [...marked, 'damp']))}
          />
        ) : null}
      </Field>

      <Button
        label="Wall details"
        variant="quiet"
        size={48}
        icon={details ? ChevronUp : ChevronDown}
        onPress={() => setDetails(!details)}
        testID="wall-details"
      />
      {details ? (
        <>
          <NumberField
            testID="wall-length"
            label="Length"
            unit="m"
            value={wall.length_m || undefined}
            min={0.1}
            max={50}
            onChange={(v) => v !== undefined && patch({ length_m: v })}
          />
          <NumberField
            testID="wall-height"
            label="Height"
            unit="m"
            value={wall.height_m}
            placeholder={room.shape.height_m ? formatNumber(room.shape.height_m) : undefined}
            min={0.5}
            max={10}
            onChange={(v) => patch({ height_m: v })}
          />
          <SwitchCard
            testID="wall-wallpaper"
            title="Wallpaper on this wall"
            value={wall.has_wallpaper}
            onValueChange={(v) => patch({ has_wallpaper: v })}
          />
          <Stepper testID="wall-radiators" label="Radiators" value={wall.radiators} onChange={(v) => patch({ radiators: v })} />
          <Stepper testID="wall-sockets" label="Sockets" value={wall.sockets} onChange={(v) => patch({ sockets: v })} />
          <NumberField
            testID="wall-skirting"
            label="Skirting length"
            unit="m"
            value={wall.skirting_length}
            placeholder={formatNumber(wall.length_m)}
            min={0}
            max={50}
            onChange={(v) => patch({ skirting_length: v })}
          />
          <WallNameField value={wall.label} onChange={(label) => label.trim() && patch({ label })} />
          <Button label="Remove wall" variant="danger" size={48} onPress={removeThisWall} testID="wall-remove" />
        </>
      ) : null}

      <NumberPad
        testID="reading-pad"
        visible={!!pad}
        title={pad && 'height' in pad ? `Reading at ${formatNumber(pad.height)} m` : editing ? whereText(editing) : 'Reading'}
        unit="%"
        value={editing?.value}
        decimals={1}
        min={0}
        max={100}
        onCommit={commit}
        camera={(actions) => <MeterCamera surveyId={surveyId} unit="%" {...actions} />}
        onClose={() => setPad(undefined)}
      />
    </>
  )
}

function WallNameField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const { text, setText, flush } = useDraft(value, onChange)
  return <TextField label="Wall name" testID="wall-name" value={text} onChangeText={setText} onBlur={flush} />
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap' },
  centre: { alignItems: 'center', justifyContent: 'center' },
  grow: { flex: 1 },
})
