// The four "What's wrong here?" tiles and the findings sheet behind each.
import { FINDINGS, type CaptureRoom } from '@core'
import type { FindingField } from '@core/catalogue'
import { matches } from '@core/util'
import { StyleSheet, View, Pressable } from 'react-native'
import { Field, NumberField, PhotoStrip } from '@/components/capture'
import { Button, ChipGroup, haptics, Sheet, Text, TrafficLight, URGENCY_OPTIONS } from '@/components/ui'
import type { PhotoView } from '@/lib/types'
import { useTheme, type IssueKey, type UrgencyKey } from '@/theme'
import { withIssue } from './edits'
import { issueInfo, ISSUES, PHOTO_CATEGORY } from './model'
import type { EditRoom } from './useRoom'

type Value = string | number | boolean | string[] | undefined

const wallsMarked = (room: CaptureRoom, issue: IssueKey) => room.walls.filter((w) => w.affected.includes(issue))

/** Something recorded for this issue that turning it off would hide. */
export function hasIssueData(room: CaptureRoom, issue: IssueKey): boolean {
  const prefix = `${issue}.`
  return (
    Object.keys(room.findings[issue] ?? {}).length > 0 ||
    wallsMarked(room, issue).length > 0 ||
    Object.entries(room.work).some(([id, state]) => id.startsWith(prefix) && state.on)
  )
}

function stateLine(room: CaptureRoom, issue: IssueKey): string {
  if (!room.issues.includes(issue)) return 'Tap if you found it'
  const walls = wallsMarked(room, issue).length
  const urgency = URGENCY_OPTIONS.find((o) => o.value === room.findings[issue]?.urgency)?.label
  const parts = [walls ? `${walls} ${walls === 1 ? 'wall' : 'walls'}` : '', urgency ?? '']
  return parts.filter(Boolean).join(' · ') || 'Add what you found'
}

export function IssueTiles({ room, onOpen }: { room: CaptureRoom; onOpen: (issue: IssueKey) => void }) {
  const { colors, radius, space, size, gap, elevation } = useTheme()
  return (
    <View style={{ gap: gap.row }}>
      <Text variant="heading" accessibilityRole="header">
        What&apos;s wrong here?
      </Text>
      <View style={[styles.grid, { gap: gap.row }]}>
        {ISSUES.map(({ key, label, icon: Icon }) => {
          const on = room.issues.includes(key)
          const kept = !on && hasIssueData(room, key)
          const swatch = colors.tone[key]
          const line = stateLine(room, key)
          return (
            <Pressable
              key={key}
              testID={`issue-${key}`}
              accessibilityRole="button"
              accessibilityLabel={[label, line, kept ? 'Your answers are kept' : ''].filter(Boolean).join(', ')}
              accessibilityState={{ selected: on }}
              onPress={() => {
                haptics.select()
                onOpen(key)
              }}
              style={[
                styles.tile,
                {
                  minHeight: size.key * 2,
                  borderRadius: radius.card,
                  padding: space.lg,
                  gap: space.xs,
                  ...elevation.raised,
                  borderWidth: size.stroke,
                  borderColor: on ? swatch.solid : colors.hairline,
                  backgroundColor: on ? swatch.soft : colors.surface,
                },
              ]}
            >
              <Icon size={size.icon.xl} color={on ? swatch.solid : colors.inkMuted} />
              <Text variant="bodyStrong">{label}</Text>
              <Text variant="caption" color={on ? key : 'inkMuted'}>
                {line}
              </Text>
              {kept ? (
                <Text variant="caption" color="inkMuted">
                  Your answers are kept
                </Text>
              ) : null}
            </Pressable>
          )
        })}
      </View>
    </View>
  )
}

export function FindingControl({
  field,
  value,
  onChange,
}: {
  field: FindingField
  value: Value
  onChange: (value: Value) => void
}) {
  const testID = `finding-${field.field}`
  const unsupported = field.unsupportedOptions ?? []
  const label = (text: string) => ({ label: text.charAt(0).toUpperCase() + text.slice(1) })
  const options = [
    ...(field.options ?? []),
    ...unsupported
      .filter((u) => !field.options?.some((o) => o.value === u.value))
      .map((u) => ({ value: u.value, ...label(u.value.replace(/_/g, ' ')) })),
  ]
  // An option that cannot be priced is only shown if an imported survey already holds it
  const offered = options.filter(
    (o) => !unsupported.some((u) => u.value === o.value) || ([] as unknown[]).concat(value ?? []).includes(o.value)
  )

  const control = () => {
    switch (field.kind) {
      case 'choice':
        if (field.field === 'urgency') {
          return <TrafficLight testID={testID} value={value as UrgencyKey | undefined} onChange={onChange} />
        }
        return (
          <ChipGroup testID={testID} options={offered} value={value as string | undefined} onChange={onChange} />
        )
      case 'multi': {
        const chosen = (value as string[] | undefined) ?? []
        return (
          <ChipGroup
            multiple
            testID={testID}
            options={offered}
            value={chosen}
            onChange={(next) => {
              const added = next.find((v) => !chosen.includes(v))
              const list = added === 'none' ? ['none'] : added ? next.filter((v) => v !== 'none') : next
              onChange(list.length ? list : undefined)
            }}
          />
        )
      }
      case 'boolean':
        return (
          <ChipGroup
            testID={testID}
            options={[
              { value: 'yes', label: 'Yes' },
              { value: 'no', label: 'No' },
            ]}
            value={value === undefined ? undefined : value ? 'yes' : 'no'}
            onChange={(v) => onChange(v === undefined ? undefined : v === 'yes')}
          />
        )
      case 'number':
        return (
          <NumberField
            testID={testID}
            label={field.label}
            unit={field.unit ?? ''}
            value={value as number | undefined}
            min={0}
            onChange={onChange}
          />
        )
      default:
        // A new kind in the catalogue must not silently vanish from the screen
        if (__DEV__) throw new Error(`No control for finding kind "${String(field.kind)}" (${field.field})`)
        return null
    }
  }

  return field.kind === 'number' && !field.help ? (
    control()
  ) : (
    <Field label={field.label} help={field.help} required={field.required}>
      {control()}
    </Field>
  )
}

export function shownFindings(room: CaptureRoom, issue: IssueKey): FindingField[] {
  const found = room.findings[issue] ?? {}
  return FINDINGS[issue].filter(
    ({ showWhen }) => !showWhen || matches(found[showWhen.field], showWhen.equals) !== (showWhen.not === true)
  )
}

function setFinding(room: CaptureRoom, issue: IssueKey, field: string, value: Value): CaptureRoom {
  const answers = { ...room.findings[issue] }
  if (value === undefined) delete answers[field]
  else answers[field] = value
  return { ...room, findings: { ...room.findings, [issue]: answers } }
}

export function FindingsSheet(props: {
  surveyId: string
  room: CaptureRoom
  photos: PhotoView[]
  issue?: IssueKey
  edit: EditRoom
  onClose: () => void
}) {
  const { surveyId, room, photos, issue, edit, onClose } = props
  const info = issue ? issueInfo(issue) : undefined
  const marked = issue === 'damp' ? wallsMarked(room, issue) : []
  const category = issue ? PHOTO_CATEGORY[issue] : ''
  return (
    <Sheet
      visible={!!issue}
      onClose={onClose}
      title={info?.label ?? ''}
      testID="findings-sheet"
      footer={<Button label="Done" onPress={onClose} testID="findings-done" />}
    >
      {issue ? (
        <>
          {issue === 'damp' ? (
            <Text color="inkMuted">
              {marked.length
                ? `Marked on: ${marked.map((w) => w.label).join(', ')}. Tap a wall on the plan to add readings.`
                : 'Tap a wall on the plan to mark where the damp is and add meter readings.'}
            </Text>
          ) : null}
          {shownFindings(room, issue).map((field) => (
            <FindingControl
              key={`${issue}-${field.field}`}
              field={field}
              value={room.findings[issue]?.[field.field]}
              onChange={(v) => edit((r) => setFinding(r, issue, field.field, v))}
            />
          ))}
          <PhotoStrip
            testID="evidence"
            title="Photos of the problem"
            surveyId={surveyId}
            target={{ step: 'room_inspection', room_id: room.id, category }}
            photos={photos.filter((p) => p.room_id === room.id && p.category === category)}
          />
          <Button
            label="Not a problem here"
            variant="quiet"
            size={48}
            testID="issue-off"
            onPress={() => {
              edit((r) => ({ ...r, issues: r.issues.filter((i) => i !== issue) }))
              onClose()
            }}
          />
        </>
      ) : null}
    </Sheet>
  )
}

/** First tap turns the issue on; any tap opens its sheet. */
export const openIssue = (edit: EditRoom, issue: IssueKey) => edit((r) => withIssue(r, issue))

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  tile: { flexBasis: '46%', flexGrow: 1 },
})
