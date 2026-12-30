import { LIMITATION_ITEMS, PROPOSAL_ITEMS, type CaptureV2 } from '@core'
import { View } from 'react-native'
import { ChoiceChip } from '@/components/capture/ChoiceChip'
import { NotesField } from '@/components/capture/NotesField'
import { Section } from '@/components/capture/Section'
import { Text } from '@/components/ui'
import { useTheme } from '@/theme'

type Update = (change: (current: CaptureV2) => CaptureV2) => void

function Picks({
  title,
  help,
  items,
  chosen,
  onToggle,
  testID,
}: {
  title: string
  help: string
  items: { id: string; label: string }[]
  chosen: string[]
  onToggle: (id: string) => void
  testID: string
}) {
  const { gap } = useTheme()
  return (
    <Section title={title} testID={testID}>
      <Text variant="label" color="inkMuted">
        {help}
      </Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: gap.row }}>
        {items.map((item) => (
          <ChoiceChip
            key={item.id}
            testID={`${testID}-${item.id}`}
            label={item.label}
            selected={chosen.includes(item.id)}
            onPress={() => onToggle(item.id)}
          />
        ))}
      </View>
    </Section>
  )
}

const toggled = (list: string[], id: string) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id])

/** What goes on the report besides the findings. Headings match the web wizard's review step. */
export function Extras({ capture, update }: { capture: CaptureV2; update: Update }) {
  const { gap } = useTheme()
  return (
    <View style={{ gap: gap.group }}>
      <Picks
        testID="proposal"
        title="Proposal items"
        help="Select the works being proposed for this survey"
        items={PROPOSAL_ITEMS}
        chosen={capture.proposal_items}
        onToggle={(id) => update((c) => ({ ...c, proposal_items: toggled(c.proposal_items, id) }))}
      />
      <Picks
        testID="limitation"
        title="Limitations and access restrictions"
        help="Select any areas that could not be fully inspected"
        items={LIMITATION_ITEMS}
        chosen={capture.limitations}
        onToggle={(id) => update((c) => ({ ...c, limitations: toggled(c.limitations, id) }))}
      />
      <Section title="Surveyor's additional comments" hint="Optional">
        <NotesField
          testID="comments"
          label="Comments"
          placeholder="Anything not covered by the rooms. It goes in the report."
          value={capture.comments ?? ''}
          onChange={(comments) => update((c) => ({ ...c, comments }))}
        />
      </Section>
    </View>
  )
}
