// The four "What's wrong here?" tiles and the findings sheet behind each.
import { FINDINGS, type CaptureRoom } from '@core'
import type { FindingField } from '@core/catalogue'
import { matches } from '@core/util'
import type { ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'
import { Field, NumberField, PhotoStrip } from '@/components/capture'
import { Button, ChipGroup, Sheet, Text, TrafficLight, URGENCY_OPTIONS } from '@/components/ui'
import type { PhotoView } from '@/lib/types'
import { useTheme, type IssueKey, type UrgencyKey } from '@/theme'
import { withIssue } from './edits'
import { IssueTile } from './IssueTile'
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
  const { gap } = useTheme()
  return (
    <View style={{ gap: gap.row }}>
      <Text variant="heading" accessibilityRole="header">
        What&apos;s wrong here?
      </Text>
      <View style={[styles.grid, { gap: gap.row }]}>
        {ISSUES.map(({ key, label }) => {
          const on = room.issues.includes(key)
          const kept = !on && hasIssueData(room, key)
          const line = stateLine(room, key)
          return (
            <IssueTile
              key={key}
              issue={key}
              on={on}
              testID={`issue-${key}`}
              accessibilityRole="button"
              accessibilityLabel={[label, line, kept ? 'Your answers are kept' : ''].filter(Boolean).join(', ')}
              accessibilityState={{ selected: on }}
              onPress={() => onOpen(key)}
            >
              <Text variant="caption" color={on ? key : 'inkMuted'}>
                {line}
              </Text>
              {kept ? (
                <Text variant="caption" color="inkMuted">
                  Your answers are kept
                </Text>
              ) : null}
            </IssueTile>
          )
        })}
      </View>
    </View>
  )
}

/** One question on its own card, marked down the side with the issue's colour. */
function Question({ issue, children }: { issue: IssueKey; children: ReactNode }) {
  const { colors, radius, space, size } = useTheme()
  return (
    <View
      style={[
        styles.clip,
        {
          borderRadius: radius.lg,
          borderWidth: size.hairline,
          borderColor: colors.border,
          padding: space.lg,
          paddingLeft: space.lg + space.xs,
          gap: space.sm,
        },
      ]}
    >
      <View style={[styles.bar, { width: space.xs, backgroundColor: colors.tone[issue].solid }]} />
      {children}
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
            <Question key={`${issue}-${field.field}`} issue={issue}>
              <FindingControl
                field={field}
                value={room.findings[issue]?.[field.field]}
                onChange={(v) => edit((r) => setFinding(r, issue, field.field, v))}
              />
            </Question>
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
  clip: { overflow: 'hidden' },
  bar: { position: 'absolute', left: 0, top: 0, bottom: 0 },
})
