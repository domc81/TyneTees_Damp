import { BUILDING_DEFECTS, CUSTOM_DEFECT_LOCATIONS, DEFECT_URGENCIES, type CaptureV2 } from '@core'
import { randomUUID } from 'expo-crypto'
import { router } from 'expo-router'
import { Activity, Check, ChevronRight, Plus, Unlink } from 'lucide-react-native'
import { useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { CustomDefectSheet, NotesField, PhotoStrip, useUpdate, withDefects } from '@/components/capture'
import { stageFrame } from '@/components/stages/stageFrame'
import {
  Button,
  Card,
  PopIn,
  PressableScale,
  Screen,
  SkeletonCard,
  SwitchCard,
  Text,
  TrafficLight,
  useToast,
} from '@/components/ui'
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
  const { capture, photos, stages, loading, save } = useSurvey(id)
  const update = useUpdate(save)
  const toast = useToast()
  const { colors, space, gap, size } = useTheme()
  const [sheet, setSheet] = useState<{ id: string; open: boolean }>()
  const [nothing, setNothing] = useState<boolean>()

  const frame = stageFrame(stages, 'outside')

  if (!capture) {
    return (
      <Screen title="Outside" {...frame}>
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
      {...frame}
      footer={
        <Button
          label="Next: Rooms"
          testID="outside-next"
          onPress={() => router.replace({ pathname: '/survey/[id]/[stage]', params: { id, stage: 'rooms' } })}
        />
      }
    >
      <View style={{ gap: gap.group }}>
        <Heading>What did you see?</Heading>
        {ALL_GROUPS.map((group) => (
          <View key={group.title} style={{ gap: space.sm }}>
            <Text variant="overline" color="inkMuted">
              {group.title}
            </Text>
            <View style={[styles.grid, { gap: gap.row }]}>
              {group.values.map((value) => (
                <DefectTile
                  key={value}
                  testID={`defect-${value}`}
                  label={label(value)}
                  selected={chosen.includes(value)}
                  onPress={() => toggle(value)}
                />
              ))}
            </View>
          </View>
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
          <View style={styles.grid}>
            <DefectTile
              testID="defect-none"
              label="Nothing to report"
              selected={nothing ?? !!external.urgency}
              onPress={() => {
                setNothing(true)
                set({ building_defects_found: false })
              }}
            />
          </View>
        ) : null}
      </View>

      {/* Edged, not shadowed: there can be many of these */}
      {chosen.map((value) => (
        <Card key={value} testID={`card-${value}`} style={styles.flat}>
          <Text variant="heading">{label(value)}</Text>
          <PhotoStrip
            surveyId={id}
            testID={`photos-${value}`}
            target={{ step: 'external_inspection', category: 'external_defect', description: label(value) }}
            photos={photosFor(value)}
          />
        </Card>
      ))}
      {custom.map((d) => {
        const category = `custom_defect_${d.id}`
        const mine = photos.filter((p) => p.category === category)
        return (
          <Card key={d.id} style={styles.flat}>
            <PressableScale
              testID={`custom-${d.id}`}
              kind="none"
              haptic="tap"
              accessibilityRole="button"
              accessibilityLabel={`Edit ${d.title || 'untitled defect'}`}
              onPress={() => setSheet({ id: d.id, open: true })}
              style={(pressed) => [
                styles.row,
                { minHeight: size.targetSm, gap: space.md },
                pressed && { backgroundColor: colors.sunken },
              ]}
            >
              <View style={[styles.text, { gap: space.xxs }]}>
                <Text variant="heading">{d.title || 'Untitled defect'}</Text>
                <Text variant="label" color="inkMuted">
                  {[
                    CUSTOM_DEFECT_LOCATIONS.find((o) => o.value === d.location)?.label,
                    DEFECT_URGENCIES.find((o) => o.value === d.urgency)?.label,
                    `${mine.length} photos`,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </Text>
              </View>
              <ChevronRight size={size.icon.chevron} color={colors.chevron} />
            </PressableScale>
            <PhotoStrip
              surveyId={id}
              testID={`custom-strip-${d.id}`}
              target={{ step: 'external_inspection', category, description: d.title.trim() || 'Custom defect' }}
              photos={mine}
            />
          </Card>
        )
      })}

      <View style={{ gap: space.md, paddingTop: gap.section - gap.group }}>
        <Heading>Any worries?</Heading>
        <SwitchCard
          testID="wall-tie"
          icon={Unlink}
          title="Wall ties"
          description="Signs the ties may be failing"
          value={external.wall_tie_concern}
          onValueChange={(wall_tie_concern) => set({ wall_tie_concern })}
        />
        <SwitchCard
          testID="cracking"
          icon={Activity}
          title="Cracking"
          description="Cracks that may be structural"
          value={external.cracking_concern}
          onValueChange={(cracking_concern) => set({ cracking_concern })}
        />
      </View>

      <View style={{ gap: space.md, paddingTop: gap.section - gap.group }}>
        <Heading>How is the outside overall?</Heading>
        <TrafficLight testID="outside-rating" value={external.urgency} onChange={(urgency) => set({ urgency })} />
      </View>

      <View style={{ gap: space.md, paddingTop: gap.section - gap.group }}>
        <Heading>Anything to add?</Heading>
        <NotesField
          label="Notes"
          placeholder="Type or talk"
          testID="outside-notes"
          value={external.notes ?? ''}
          onChange={(notes) => set({ notes })}
          voice={{ surveyId: id, target: { kind: 'external' } }}
        />
      </View>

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

function Heading({ children }: { children: string }) {
  return (
    <Text variant="heading" accessibilityRole="header">
      {children}
    </Text>
  )
}

/** Half-width and tall enough to hit while looking up at the roof. */
function DefectTile({
  label,
  selected,
  onPress,
  testID,
}: {
  label: string
  selected: boolean
  onPress: () => void
  testID: string
}) {
  const { scheme, colors, radius, space, size } = useTheme()
  const [touched, setTouched] = useState(false)
  return (
    <PressableScale
      testID={testID}
      kind="tile"
      haptic="select"
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked: selected }}
      onPress={() => {
        setTouched(true)
        onPress()
      }}
      style={(pressed) => [
        styles.tile,
        {
          minHeight: size.switchRow,
          gap: space.sm,
          padding: space.md,
          borderRadius: radius.lg,
          borderWidth: size.border,
          borderColor: selected ? colors.accent : colors.hairline,
          backgroundColor: selected
            ? colors.accentSoft
            : pressed
              ? colors.sunken
              : scheme === 'dark'
                ? colors.surface2
                : colors.surface,
        },
      ]}
    >
      <View
        collapsable={false}
        style={[
          styles.tick,
          {
            width: size.status,
            height: size.status,
            borderRadius: radius.pill,
            borderWidth: size.border,
            borderColor: selected ? colors.accent : colors.borderStrong,
            backgroundColor: selected ? colors.accent : 'transparent',
          },
        ]}
      >
        {selected ? (
          <PopIn animate={touched}>
            <Check size={size.icon.xs} color={colors.onAccent} strokeWidth={size.stroke + 1} />
          </PopIn>
        ) : null}
      </View>
      <Text variant="label" color={selected ? 'accentInk' : 'ink'} style={styles.text}>
        {label}
      </Text>
    </PressableScale>
  )
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  // Grows to the full row when it is alone on one
  tile: { flexDirection: 'row', alignItems: 'center', flexGrow: 1, flexBasis: '45%' },
  tick: { alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center' },
  text: { flex: 1 },
  flat: { boxShadow: undefined },
})
