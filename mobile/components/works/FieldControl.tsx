import { describeValue, fieldRange, type FieldValue, type FieldView } from '@core'
import { Plus, Sparkles, Trash2 } from 'lucide-react-native'
import { useState, type ReactNode } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import type { DuctingComponent, JoistEntry } from '../../../survey-system/src/types/survey-wizard.types'
import { formatNumber } from '@/components/capture/format'
import { Button, ChipGroup, haptics, NumberPad, Numeral, Text } from '@/components/ui'
import { useTheme } from '@/theme'
import type { WorkActions } from './useWorkActions'

type Box = {
  label: string
  value?: number
  unit: string
  decimals: number
  min?: number
  max?: number
  ghost?: boolean
  state?: string
  hideLabel?: boolean
  onChange: (value: number | undefined) => void
  testID: string
}

/** A tappable figure. A suggested one is a dashed ghost until accepted. */
function ValueBox(props: Box) {
  const { label, value, unit, decimals, min, max, ghost, state, hideLabel, onChange, testID } = props
  const { colors, radius, space, size } = useTheme()
  const [open, setOpen] = useState(false)
  const set = value !== undefined
  const spoken = set ? `${formatNumber(value)} ${unit}`.trim() : 'not entered'
  return (
    <>
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={[label, spoken, state].filter(Boolean).join(', ')}
        onPress={() => {
          haptics.tap()
          setOpen(true)
        }}
        style={({ pressed }) => [
          styles.box,
          {
            minHeight: size.targetSm,
            borderRadius: radius.md,
            paddingHorizontal: space.md,
            paddingVertical: space.xs,
            borderWidth: size.border,
            borderStyle: ghost ? 'dashed' : 'solid',
            borderColor: pressed || ghost ? colors.accent : colors.border,
            backgroundColor: ghost || pressed ? colors.accentSoft : colors.surface,
          },
        ]}
      >
        {hideLabel ? null : (
          <Text variant="caption" color="inkMuted">
            {label}
          </Text>
        )}
        <Numeral
          value={set ? formatNumber(value) : '–'}
          unit={unit || undefined}
          size="small"
          roll={false}
          color={set && !ghost ? 'ink' : 'inkMuted'}
        />
      </Pressable>
      <NumberPad
        visible={open}
        title={label}
        unit={unit}
        value={value}
        decimals={decimals}
        min={min}
        max={max}
        onCommit={onChange}
        onClose={() => setOpen(false)}
        testID={`${testID}-pad`}
      />
    </>
  )
}

function Remove({ label, onPress, testID }: { label: string; onPress: () => void; testID: string }) {
  const { colors, size } = useTheme()
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => {
        haptics.tap()
        onPress()
      }}
      style={[styles.centre, { width: size.targetSm, minHeight: size.targetSm }]}
    >
      <Trash2 size={size.icon.md} color={colors.inkMuted} />
    </Pressable>
  )
}

const replace = <T,>(list: T[], at: number, item: T) => list.map((x, i) => (i === at ? item : x))
const without = <T,>(list: T[], at: number) => list.filter((_, i) => i !== at)

export function FieldControl({
  itemId,
  view,
  actions,
}: {
  itemId: string
  view: FieldView
  actions: WorkActions
}) {
  const { field, state, value, derived } = view
  const { colors, space, gap, size, radius } = useTheme()
  const id = `f-${itemId}-${field.field}`
  const unit = field.unit ?? ''
  const ghost = state === 'suggested'
  const spoken = ghost ? 'suggested, not accepted' : state === 'changed' ? 'changed by you' : undefined
  const change = (next: FieldValue | undefined) =>
    actions.set(itemId, field.field, Array.isArray(next) && !next.length ? undefined : next)
  const options = (field.options ?? []).filter(
    (o) =>
      !(field.unsupportedOptions as string[] | undefined)?.includes(o.value) ||
      o.value === value ||
      (value as { type?: string; size?: string }[] | undefined)?.some?.((x) => (x.size ?? x.type) === o.value)
  )
  const [picking, setPicking] = useState(false)
  const range = fieldRange(field)
  // One row of a list: a length, or the metres of one joist.
  const row = fieldRange({ ...field, kind: 'number', unit: 'm' })

  const add = (label: string, onPress: () => void) => (
    <Button label={label} icon={Plus} variant="outline" size={48} onPress={onPress} testID={`${id}-add`} />
  )

  let control: ReactNode
  if (field.kind === 'number' || field.kind === 'count') {
    control = (
      <ValueBox
        testID={id}
        hideLabel
        label={field.label}
        unit={unit}
        value={value as number | undefined}
        decimals={field.kind === 'count' ? 0 : 2}
        min={range.min}
        max={range.max}
        ghost={ghost}
        state={spoken}
        onChange={change}
      />
    )
  } else if (field.kind === 'choice') {
    control = (
      <ChipGroup
        testID={id}
        accessibilityLabel={field.label}
        options={options}
        value={value as string | undefined}
        onChange={(v) => (v === undefined && ghost ? actions.accept(itemId, [field.field]) : change(v))}
      />
    )
  } else if (field.kind === 'boolean') {
    control = (
      <ChipGroup
        testID={id}
        accessibilityLabel={field.label}
        options={[
          { value: 'yes', label: 'Yes' },
          { value: 'no', label: 'No' },
        ]}
        value={value === undefined ? undefined : value ? 'yes' : 'no'}
        onChange={(v) => (v === undefined && ghost ? actions.accept(itemId, [field.field]) : change(v && v === 'yes'))}
      />
    )
  } else if (field.kind === 'lengths') {
    const list = (value as number[] | undefined) ?? []
    control = (
      <View style={{ gap: gap.row }}>
        {list.map((length, i) => (
          <View key={i} style={[styles.row, { gap: gap.row }]}>
            <View style={styles.grow}>
              <ValueBox
                testID={`${id}-${i}`}
                label={`Length ${i + 1}`}
                unit={unit}
                value={length}
                decimals={2}
                min={0}
                max={row.max}
                ghost={ghost}
                state={spoken}
                onChange={(v) => change(v === undefined ? without(list, i) : replace(list, i, v))}
              />
            </View>
            <Remove testID={`${id}-${i}-remove`} label={`Remove length ${i + 1}`} onPress={() => change(without(list, i))} />
          </View>
        ))}
        <NewLength id={id} unit={unit} max={row.max} label="Add a length" onAdd={(v) => change([...list, v])} />
      </View>
    )
  } else if (field.kind === 'joists') {
    const list = (value as JoistEntry[] | undefined) ?? []
    control = (
      <View style={{ gap: gap.group }}>
        {list.map((joist, i) => {
          const set = (patch: Partial<JoistEntry>) => change(replace(list, i, { ...joist, ...patch }))
          return (
            <View
              key={i}
              style={{ gap: gap.row, padding: space.md, borderRadius: radius.md, backgroundColor: colors.sunken }}
            >
              <ChipGroup
                testID={`${id}-${i}-size`}
                accessibilityLabel={`Size of joist ${i + 1}`}
                options={options}
                value={joist.size}
                onChange={(v) => v && set({ size: v })}
              />
              <View style={[styles.row, { gap: gap.row }]}>
                <View style={styles.grow}>
                  <ValueBox
                    testID={`${id}-${i}-quantity`}
                    label="Number"
                    unit=""
                    value={joist.quantity || undefined}
                    decimals={0}
                    min={0}
                    max={range.max}
                    onChange={(v) => set({ quantity: v ?? 0 })}
                  />
                </View>
                <View style={styles.grow}>
                  <ValueBox
                    testID={`${id}-${i}-length`}
                    label="Length of each"
                    unit="m"
                    value={joist.length || undefined}
                    decimals={2}
                    min={0}
                    max={row.max}
                    onChange={(v) => set({ length: v ?? 0 })}
                  />
                </View>
                <Remove testID={`${id}-${i}-remove`} label={`Remove joist ${i + 1}`} onPress={() => change(without(list, i))} />
              </View>
            </View>
          )
        })}
        {add('Add joists', () => change([...list, { size: options[0].value, quantity: 0, length: 0 }]))}
      </View>
    )
  } else {
    const list = (value as DuctingComponent[] | undefined) ?? []
    control = (
      <View style={{ gap: gap.row }}>
        {list.map((part, i) => {
          const name = options.find((o) => o.value === part.type)?.label ?? part.type
          return (
            <View key={part.type} style={[styles.row, { gap: gap.row }]}>
              <Text variant="bodyStrong" style={styles.grow}>
                {name}
              </Text>
              <View style={{ minWidth: size.key }}>
                <ValueBox
                  testID={`${id}-${i}-count`}
                  label={`Number of ${name}`}
                  hideLabel
                  unit=""
                  value={part.count}
                  decimals={0}
                  min={0}
                  max={range.max}
                  onChange={(v) =>
                    change(v === undefined ? without(list, i) : replace(list, i, { ...part, count: v }))
                  }
                />
              </View>
              <Remove testID={`${id}-${i}-remove`} label={`Remove ${name}`} onPress={() => change(without(list, i))} />
            </View>
          )
        })}
        {picking ? (
          <ChipGroup
            testID={`${id}-type`}
            accessibilityLabel="Which part?"
            options={options.filter((o) => !list.some((p) => p.type === o.value))}
            value={undefined}
            onChange={(v) => {
              setPicking(false)
              if (v) change([...list, { type: v as DuctingComponent['type'], count: 1 }])
            }}
          />
        ) : (
          add('Add a part', () => setPicking(true))
        )}
      </View>
    )
  }

  const note = field.derive?.note
  const caption = {
    calculated: 'From your measurements',
    suggested: note ? `Suggested: ${note[0].toLowerCase()}${note.slice(1)}` : 'Suggested',
    accepted: 'Accepted',
    changed: derived === undefined ? '' : `You changed this. Measurements give ${describeValue(field, derived)}`,
    answered: undefined,
    empty: field.required ? 'Needed' : undefined,
  }[state]
  const boxed = field.kind === 'number' || field.kind === 'count'
  const source = caption ? (
    <Text variant="caption" color={ghost || state === 'changed' ? 'accentInk' : 'inkMuted'} testID={`${id}-caption`}>
      {caption}
    </Text>
  ) : null

  return (
    <View style={{ gap: space.xs }}>
      <Text variant="label">{field.label}</Text>
      {field.help ? (
        <Text variant="caption" color="inkMuted">
          {field.help}
        </Text>
      ) : null}
      {boxed ? null : source}
      <View style={[styles.row, styles.wrap, { gap: gap.row }]}>
        <View style={boxed ? [styles.grow, { minWidth: size.key * 2 }] : styles.full}>{control}</View>
        {ghost ? (
          <Button
            label="Accept"
            variant="secondary"
            size={48}
            accessibilityLabel={`Accept ${field.label}`}
            onPress={() => actions.accept(itemId, [field.field])}
            testID={`accept-${itemId}-${field.field}`}
          />
        ) : null}
      </View>
      {boxed ? source : null}
      {view.ai ? (
        <View testID={`${id}-ai`} style={[styles.row, { gap: space.xs }]}>
          <Sparkles size={size.icon.xs} color={colors.accentInk} />
          <Text variant="caption" color="accentInk">
            From what you said
          </Text>
        </View>
      ) : null}
      {state === 'changed' && derived !== undefined ? (
        <Button
          label={`Use ${describeValue(field, derived)}`}
          variant="outline"
          size={48}
          onPress={() => actions.useMeasured(itemId, field.field)}
          testID={`use-${itemId}-${field.field}`}
        />
      ) : null}
    </View>
  )
}

function NewLength(props: { id: string; unit: string; max: number; label: string; onAdd: (value: number) => void }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button label={props.label} icon={Plus} variant="outline" size={48} onPress={() => setOpen(true)} testID={`${props.id}-add`} />
      <NumberPad
        visible={open}
        title="New length"
        unit={props.unit}
        value={undefined}
        decimals={2}
        min={0}
        max={props.max}
        onCommit={(v) => v !== undefined && props.onAdd(v)}
        onClose={() => setOpen(false)}
        testID={`${props.id}-add-pad`}
      />
    </>
  )
}

const styles = StyleSheet.create({
  box: { justifyContent: 'center' },
  centre: { alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center' },
  wrap: { flexWrap: 'wrap' },
  grow: { flex: 1 },
  full: { width: '100%' },
})
