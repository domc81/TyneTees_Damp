import { BUILDING_DEFECTS, CUSTOM_DEFECT_LOCATIONS, DEFECT_URGENCIES, type CaptureV2 } from '@core'
import { randomUUID } from 'expo-crypto'
import { router } from 'expo-router'
import { Plus } from 'lucide-react-native'
import { useState } from 'react'
import { View } from 'react-native'
import {
  ChoiceChip,
  CustomDefectSheet,
  Field,
  NotesField,
  PhotoStrip,
  Section,
  useUpdate,
  withDefects,
} from '@/components/capture'
import { SyncStatus } from '@/components/survey/SyncStatus'
import { Button, Card, Screen, SkeletonCard, SwitchCard, Text, TrafficLight, useToast } from '@/components/ui'
import { useSurvey } from '@/lib/app'
import { useTheme } from '@/theme'

type Defect = CaptureV2['external']['building_defects'][number]

const GROUPS: { title: string; values: Defect[] }[] = [
  {
    title: 'Roof and chimney',
    values: [
      'chimney_pointing',
      'chimney_flashings',
      'ridge_tiles',
      'verge_pointing',
      'hip_pointing',
      'slipped_slates',
      'loose_slates',
      'missing_slates',
    ],
  },
  { title: 'Gutters', values: ['defective_gutters', 'blocked_gutters'] },
  {
    title: 'Walls and openings',
    values: [
      'external_pointing',
      'perished_paintwork',
      'wet_rot_joinery',
      'perished_brickwork',
      'defective_joint',
      'wall_cracks',
      'lintel_cracks',
    ],
  },
  { title: 'Ground', values: ['high_ground_levels'] },
]
// Anything added to the list later still shows
const OTHER = BUILDING_DEFECTS.map((d) => d.value).filter((v) => !GROUPS.some((g) => g.values.includes(v)))
const ALL_GROUPS = OTHER.length ? [...GROUPS, { title: 'Other', values: OTHER }] : GROUPS

const label = (value: string) => BUILDING_DEFECTS.find((d) => d.value === value)?.label ?? value

export function Outside({ id }: { id: string }) {
  const { capture, photos, loading, save } = useSurvey(id)
  const update = useUpdate(save)
  const toast = useToast()
  const { space, gap } = useTheme()
  const [sheet, setSheet] = useState<{ id: string; open: boolean }>()
  const [nothing, setNothing] = useState<boolean>()

  if (!capture) {
    return (
      <Screen title="Outside">
        {loading ? <SkeletonCard /> : <Text color="inkMuted">This survey is not on this phone yet.</Text>}
      </Screen>
    )
  }

  const external = capture.external
  const chosen = external.building_defects ?? []
  const custom = external.custom_defects ?? []
  const empty = !chosen.length && !custom.length
  const set = (patch: Partial<CaptureV2['external']>) =>
    update((c) => ({ ...c, external: { ...c.external, ...patch } }))
  const photosFor = (value: string) =>
    photos.filter((p) => p.category === 'external_defect' && p.description === label(value))

  const toggle = (value: Defect) => {
    if (chosen.includes(value) && photosFor(value).length) {
      toast.show({ message: 'Photos kept. Choose it again to see them.' })
    }
    setNothing(false)
    update((c) => {
      const list = c.external.building_defects ?? []
      return withDefects(c, {
        building_defects: list.includes(value) ? list.filter((v) => v !== value) : [...list, value],
      })
    })
  }

  return (
    <Screen
      title="Outside"
      testID="stage-screen-outside"
      footer={
        <Button
          label="Next: Rooms"
          testID="outside-next"
          onPress={() => router.replace({ pathname: '/survey/[id]/[stage]', params: { id, stage: 'rooms' } })}
        />
      }
    >
      <SyncStatus />
      <Section title="What did you see?">
        {ALL_GROUPS.map((group) => (
          <Field key={group.title} label={group.title}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: gap.row }}>
              {group.values.map((value) => (
                <ChoiceChip
                  key={value}
                  testID={`defect-${value}`}
                  label={label(value)}
                  selected={chosen.includes(value)}
                  onPress={() => toggle(value)}
                />
              ))}
            </View>
          </Field>
        ))}
        <Button
          label="Something else"
          icon={Plus}
          variant="secondary"
          size={48}
          testID="defect-add"
          onPress={() => {
            setNothing(false)
            setSheet({ id: randomUUID().toLowerCase(), open: true })
          }}
        />
        {empty ? (
          <ChoiceChip
            testID="defect-none"
            label="Nothing to report"
            selected={nothing ?? !!external.urgency}
            onPress={() => {
              setNothing(true)
              set({ building_defects_found: false })
            }}
          />
        ) : null}
      </Section>

      {chosen.map((value) => (
        <Card key={value} testID={`card-${value}`}>
          <Text variant="bodyStrong">{label(value)}</Text>
          <PhotoStrip
            surveyId={id}
            testID={`photos-${value}`}
            target={{ step: 'external_inspection', category: 'external_defect', description: label(value) }}
            photos={photosFor(value)}
          />
        </Card>
      ))}
      {custom.map((d) => (
        <Card
          key={d.id}
          testID={`custom-${d.id}`}
          accessibilityLabel={`Edit ${d.title || 'untitled defect'}`}
          onPress={() => setSheet({ id: d.id, open: true })}
        >
          <Text variant="bodyStrong">{d.title || 'Untitled defect'}</Text>
          <Text variant="label" color="inkMuted">
            {[
              CUSTOM_DEFECT_LOCATIONS.find((o) => o.value === d.location)?.label,
              DEFECT_URGENCIES.find((o) => o.value === d.urgency)?.label,
              `${photos.filter((p) => p.category === `custom_defect_${d.id}`).length} photos`,
            ]
              .filter(Boolean)
              .join(' · ')}
          </Text>
        </Card>
      ))}

      <View style={{ gap: space.md }}>
        <Text variant="heading" accessibilityRole="header">
          Any worries?
        </Text>
        <SwitchCard
          testID="wall-tie"
          title="Wall ties"
          description="Signs the ties may be failing"
          value={external.wall_tie_concern}
          onValueChange={(wall_tie_concern) => set({ wall_tie_concern })}
        />
        <SwitchCard
          testID="cracking"
          title="Cracking"
          description="Cracks that may be structural"
          value={external.cracking_concern}
          onValueChange={(cracking_concern) => set({ cracking_concern })}
        />
      </View>

      <Section title="How is the outside overall?">
        <TrafficLight testID="outside-rating" value={external.urgency} onChange={(urgency) => set({ urgency })} />
      </Section>

      <Section title="Anything to add?">
        <NotesField
          label="Notes"
          placeholder="Type or talk"
          testID="outside-notes"
          value={external.notes ?? ''}
          onChange={(notes) => set({ notes })}
          voice={{ surveyId: id, target: { kind: 'external' } }}
        />
      </Section>

      {sheet ? (
        <CustomDefectSheet
          key={sheet.id}
          surveyId={id}
          defectId={sheet.id}
          defect={custom.find((d) => d.id === sheet.id)}
          visible={sheet.open}
          onClose={() => setSheet((s) => s && { ...s, open: false })}
          save={save}
        />
      ) : null}
    </Screen>
  )
}
