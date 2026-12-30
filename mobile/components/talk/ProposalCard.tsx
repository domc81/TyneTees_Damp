import type { CaptureRoom } from '@core'
import { Check, History, Quote, Sparkles } from 'lucide-react-native'
import { StyleSheet, View } from 'react-native'
import { RoomPlan } from '@/components/room/RoomPlan'
import { Button, IssueBadge, Numeral, PopIn, StatusChip, Text } from '@/components/ui'
import type { PendingProposal } from '@/lib/talk'
import { useTheme } from '@/theme'

const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1)

/** "moisture reading 28 % WME, front wall" */
export function spoken({ text }: PendingProposal) {
  const what = [lower(text.title), text.value?.value, text.value?.unit].filter(Boolean).join(' ')
  return [what, lower(text.overline), text.detail && lower(text.detail)].filter(Boolean).join(', ')
}

export function ProposalCard({
  item,
  room,
  added,
  onAdd,
  onDismiss,
}: {
  item: PendingProposal
  room?: CaptureRoom
  added: boolean
  onAdd: () => void
  onDismiss: () => void
}) {
  const { proposal, text } = item
  const { colors, radius, space, size, level } = useTheme()
  const walls = 'wallId' in proposal ? [proposal.wallId] : 'wallIds' in proposal ? (proposal.wallIds ?? []) : []
  // A note is the surveyor's own words: the quote is the whole of it
  const note = proposal.kind === 'note'
  const onPlan = !!room && walls.some((id) => room.walls.some((w) => w.id === id))

  return (
    <View
      testID={`proposal-${item.id}`}
      collapsable={false}
      style={[styles.card, level.raised, { borderRadius: radius.card }]}
    >
      <View
        testID={`proposal-bar-${item.id}`}
        style={{ width: space.xs, backgroundColor: text.issue ? colors.tone[text.issue].solid : colors.accent }}
      />
      <View style={[styles.grow, { padding: space.lg, gap: space.md }]}>
        {note ? null : (
          <View style={[styles.row, { gap: space.sm, flexWrap: 'wrap' }]}>
            <View style={[styles.row, styles.grow, { gap: space.sm }]}>
              {text.issue ? <IssueBadge issue={text.issue} /> : null}
              <Text variant="overline" color="inkMuted" style={styles.shrink}>
                {text.overline}
              </Text>
            </View>
            <StatusChip label="Suggested" icon={Sparkles} tone="accent" />
          </View>
        )}
        <View style={[styles.row, { gap: space.md }]}>
          <View style={[styles.grow, { gap: space.xs }]}>
            <Text variant="heading">{text.title}</Text>
            {text.value ? <Numeral value={text.value.value} unit={text.value.unit} roll={false} /> : null}
            {text.detail && !note ? (
              <Text variant="label" color="inkMuted">
                {text.detail}
              </Text>
            ) : null}
          </View>
          {onPlan ? (
            <View testID={`proposal-plan-${item.id}`}>
              <RoomPlan
                room={room}
                thumbnail
                thumbSize={size.key}
                selected={walls.length === 1 ? walls[0] : undefined}
                treated={walls}
              />
            </View>
          ) : null}
        </View>
        {text.replaces ? (
          <View style={[styles.row, { gap: space.sm }]}>
            <History size={size.icon.sm} color={colors.tone.amber.solid} />
            <Text variant="label" color="amber" style={styles.grow}>
              {text.replaces}
            </Text>
          </View>
        ) : null}
        <View style={[styles.quote, { gap: space.sm, padding: space.md, borderRadius: radius.md, backgroundColor: colors.sunken }]}>
          <Quote size={size.icon.sm} color={colors.inkMuted} />
          <Text variant="label" color="inkMuted" style={styles.grow}>
            {`“${proposal.quote}”`}
          </Text>
        </View>
        <View style={[styles.row, { gap: space.sm }]}>
          <Button
            label="Not this"
            variant="quiet"
            size={48}
            accessibilityLabel={`Not this: ${spoken(item)}`}
            onPress={onDismiss}
            testID={`dismiss-${item.id}`}
            style={styles.grow}
          />
          {added ? (
            <View style={[styles.grow, styles.added, { minHeight: size.targetSm }]} accessibilityLabel="Added">
              <PopIn animate>
                <Check size={size.icon.lg} color={colors.tone.green.solid} />
              </PopIn>
            </View>
          ) : (
            <Button
              label="Add"
              variant="secondary"
              size={48}
              accessibilityLabel={`Add ${spoken(item)}`}
              onPress={onAdd}
              testID={`add-${item.id}`}
              style={styles.grow}
            />
          )}
        </View>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center' },
  quote: { flexDirection: 'row', alignItems: 'flex-start' },
  added: { alignItems: 'center', justifyContent: 'center' },
  grow: { flex: 1 },
  shrink: { flexShrink: 1 },
})
