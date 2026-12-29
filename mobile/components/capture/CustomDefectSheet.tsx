import { CUSTOM_DEFECT_LOCATIONS, DEFECT_URGENCIES, type CaptureV2 } from '@core'
import { useEffect, useRef } from 'react'
import { TextInput } from 'react-native'
import { Button, ChipGroup, Sheet, useToast } from '@/components/ui'
import { usePhotos, useVoice } from '@/lib/app'
import { useTheme } from '@/theme'
import { Field } from './Field'
import { NotesField } from './NotesField'
import { PhotoStrip } from './PhotoStrip'
import { useDraft } from './useDraft'
import { useUpdate } from './useUpdate'

export type CustomDefect = NonNullable<CaptureV2['external']['custom_defects']>[number]

/** Keeps `building_defects_found` in step with the two lists, as the web does. */
export function withDefects(
  capture: CaptureV2,
  patch: Partial<Pick<CaptureV2['external'], 'building_defects' | 'custom_defects'>>
): CaptureV2 {
  const external = { ...capture.external, ...patch }
  external.building_defects_found = !!(external.building_defects?.length || external.custom_defects?.length)
  return { ...capture, external }
}

type Props = {
  surveyId: string
  defectId: string
  defect?: CustomDefect
  visible: boolean
  onClose: () => void
  save: Parameters<typeof useUpdate>[0]
}

/** The defect is only stored once something is recorded about it, so closing an empty sheet leaves nothing. */
export function CustomDefectSheet({ surveyId, defectId, defect, visible, onClose, save }: Props) {
  const update = useUpdate(save)
  const toast = useToast()
  const deleted = useRef(false)
  const { photos } = usePhotos(surveyId)
  const { recording, notes } = useVoice(surveyId, { kind: 'custom_defect', defectId })
  const category = `custom_defect_${defectId}`
  const mine = photos.filter((p) => p.category === category)

  const upsert = (patch: Partial<CustomDefect>) => {
    if (deleted.current) return
    update((c) => {
      const list = c.external.custom_defects ?? []
      return withDefects(c, {
        custom_defects: list.some((d) => d.id === defectId)
          ? list.map((d) => (d.id === defectId ? { ...d, ...patch } : d))
          : [...list, { id: defectId, title: '', ...patch }],
      })
    })
  }

  // A photo or a voice note needs the defect to exist for it to belong to.
  const attached = !defect && (mine.length > 0 || recording || notes.length > 0)
  useEffect(() => {
    if (attached) upsert({})
  })

  const title = useDraft(defect?.title ?? '', (v) => upsert({ title: v }))
  const action = useDraft(defect?.action ?? '', (v) => upsert({ action: v }))

  const close = () => {
    title.flush()
    action.flush()
    onClose()
  }

  const remove = () => {
    deleted.current = true
    onClose()
    if (!defect) return
    let at = 0
    update((c) => {
      const list = c.external.custom_defects ?? []
      at = Math.max(0, list.findIndex((d) => d.id === defectId))
      return withDefects(c, { custom_defects: list.filter((d) => d.id !== defectId) })
    })
    toast.show({
      message: 'Defect deleted',
      actionLabel: 'Undo',
      onAction: () =>
        update((c) => {
          const list = c.external.custom_defects ?? []
          if (list.some((d) => d.id === defectId)) return c
          return withDefects(c, { custom_defects: [...list.slice(0, at), defect, ...list.slice(at)] })
        }),
    })
  }

  return (
    <Sheet
      visible={visible}
      onClose={close}
      title="Something else"
      testID="custom-defect"
      footer={<Button label="Done" onPress={close} testID="custom-defect-done" />}
    >
      <Field label="What is it?">
        <Input label="What is it?" placeholder="Damaged coping stones" draft={title} testID="custom-title" />
      </Field>
      <Field label="Where?">
        <ChipGroup
          testID="custom-location"
          options={CUSTOM_DEFECT_LOCATIONS}
          value={defect?.location}
          onChange={(location) => upsert({ location })}
        />
      </Field>
      <Field label="How soon?">
        <ChipGroup
          testID="custom-urgency"
          options={DEFECT_URGENCIES}
          value={defect?.urgency}
          onChange={(urgency) => upsert({ urgency })}
        />
      </Field>
      <Field label="What should be done?">
        <Input label="What should be done?" placeholder="Rebed the stones" draft={action} testID="custom-action" />
      </Field>
      <NotesField
        label="Notes"
        placeholder="Type or talk"
        testID="custom-notes"
        value={defect?.description ?? ''}
        onChange={(description) => (description || defect) && upsert({ description })}
        voice={{ surveyId, target: { kind: 'custom_defect', defectId } }}
      />
      <PhotoStrip
        surveyId={surveyId}
        title="Photos"
        testID="custom-photos"
        target={{
          step: 'external_inspection',
          category,
          description: defect?.title.trim() || 'Custom defect',
        }}
        photos={mine}
      />
      <Button label="Delete this defect" variant="danger" size={48} onPress={remove} testID="custom-delete" />
    </Sheet>
  )
}

function Input({
  label,
  placeholder,
  draft,
  testID,
}: {
  label: string
  placeholder: string
  draft: ReturnType<typeof useDraft>
  testID: string
}) {
  const { colors, radius, space, size, type, fontScale } = useTheme()
  return (
    <TextInput
      testID={testID}
      accessibilityLabel={label}
      placeholder={placeholder}
      placeholderTextColor={colors.inkMuted}
      selectionColor={colors.accent}
      maxFontSizeMultiplier={fontScale.body}
      value={draft.text}
      onChangeText={draft.setText}
      onBlur={draft.flush}
      style={{
        fontSize: type.body.fontSize,
        minHeight: size.target,
        borderRadius: radius.md,
        paddingHorizontal: space.lg,
        color: colors.ink,
        backgroundColor: colors.sunken,
      }}
    />
  )
}
