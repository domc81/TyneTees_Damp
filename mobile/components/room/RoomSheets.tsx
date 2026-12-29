// Adding a room, and renaming, moving or deleting one.
import { FLOOR_LEVELS, type CaptureRoom } from '@core'
import { randomUUID } from 'expo-crypto'
import { useState } from 'react'
import { View } from 'react-native'
import { Field, useDraft } from '@/components/capture'
import { TextField } from '@/components/TextField'
import { Button, Chip, ChipGroup, Sheet, useToast } from '@/components/ui'
import { useSurvey } from '@/lib/app'
import { useTheme } from '@/theme'
import type { FloorLevel } from '../../../survey-system/src/types/survey-wizard.types'
import { floorLabel, nameChips, newRoom, uniqueName } from './model'

const FLOORS = FLOOR_LEVELS.map((f) => ({ value: f.value, label: floorLabel(f.value) }))

export function AddRoomSheet(props: {
  surveyId: string
  visible: boolean
  onClose: () => void
  onAdded: (roomId: string) => void
}) {
  const { visible, onClose } = props
  return (
    <Sheet visible={visible} onClose={onClose} title="Add a room" testID="add-room">
      {visible ? <AddRoom {...props} /> : null}
    </Sheet>
  )
}

function AddRoom({ surveyId, onClose, onAdded }: { surveyId: string; onClose: () => void; onAdded: (id: string) => void }) {
  const { capture, save } = useSurvey(surveyId)
  const { gap } = useTheme()
  const toast = useToast()
  const rooms = capture?.rooms ?? []
  const [picked, setPicked] = useState<FloorLevel>()
  const [typed, setTyped] = useState('')
  const [busy, setBusy] = useState(false)
  const floor = picked ?? rooms[rooms.length - 1]?.floor_level ?? 'ground'

  const add = async (wanted: string) => {
    if (busy || !wanted.trim()) return
    setBusy(true)
    const id = randomUUID()
    try {
      await save((c) => ({ ...c, rooms: [...c.rooms, newRoom(id, uniqueName(c.rooms, wanted), floor)] }))
      onClose()
      onAdded(id)
    } catch {
      setBusy(false)
      toast.show({ message: 'The room could not be added. Please try again.', tone: 'error' })
    }
  }

  return (
    <>
      <Field label="Which floor?">
        <ChipGroup testID="floor" options={FLOORS} value={floor} onChange={(v) => v && setPicked(v)} />
      </Field>
      <Field label="Which room?">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: gap.row }}>
          {nameChips(rooms).map((name) => (
            <Chip key={name} testID={`room-name-${name}`} label={name} selected={false} onPress={() => void add(name)} />
          ))}
        </View>
      </Field>
      <TextField
        testID="room-name-input"
        label="Or type a name"
        value={typed}
        onChangeText={setTyped}
        returnKeyType="done"
        onSubmitEditing={() => void add(typed)}
      />
      <Button
        label="Add this room"
        variant="secondary"
        disabled={!typed.trim() || busy}
        onPress={() => void add(typed)}
        testID="room-name-add"
      />
    </>
  )
}

export function EditRoomSheet(props: {
  room: CaptureRoom
  visible: boolean
  onClose: () => void
  onChange: (change: Partial<Pick<CaptureRoom, 'name' | 'floor_level'>>) => void
  onDelete: () => void
}) {
  const { room, visible, onClose, onChange, onDelete } = props
  return (
    <Sheet visible={visible} onClose={onClose} title="Room details" testID="edit-room">
      {visible ? (
        <>
          <NameField value={room.name} onChange={(name) => name.trim() && onChange({ name: name.trim() })} />
          <Field label="Which floor?">
            <ChipGroup
              testID="floor"
              options={FLOORS}
              value={room.floor_level}
              onChange={(v) => v && onChange({ floor_level: v })}
            />
          </Field>
          <Button label="Done" onPress={onClose} testID="edit-room-done" />
          <Button label="Delete this room" variant="danger" size={48} onPress={onDelete} testID="delete-room" />
        </>
      ) : null}
    </Sheet>
  )
}

function NameField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const { text, setText, flush } = useDraft(value, onChange)
  return <TextField label="Name" testID="rename-input" value={text} onChangeText={setText} onBlur={flush} />
}
