import { Check, ChevronRight, CloudUpload, Smartphone } from 'lucide-react-native'
import { StyleSheet, View, useWindowDimensions } from 'react-native'
import { ISSUE_META, PressableScale, StatusChip, Text } from '@/components/ui'
import type { JobEntry } from '@/lib/repo'
import { useTheme } from '@/theme'
import { displayName, issuesOf, isDone, rowState, street } from './job'

export type JobRowProps = {
  job: JobEntry
  /** Left column: a time or a date over a smaller line */
  when: { top: string | null; bottom: string }
  /** Spoken before and after the name; not all of it is drawn */
  spoken: { before?: string; after: (string | null | undefined)[] }
  /** Hairline instead of a shadow, for long lists */
  flat?: boolean
  onPress: (job: JobEntry) => void
}

export function JobRow({ job, when, spoken, flat, onPress }: JobRowProps) {
  const { colors, radius, space, size, level, gap } = useTheme()
  const { fontScale } = useWindowDimensions()
  const done = isDone(job)
  const state = rowState(job)
  const title = displayName(job)
  const address = street(job)
  const issues = issuesOf(job)
  // One width for every card, so the times line up down the list
  const column = size.key * Math.min(Math.max(fontScale, 1), 1.3)
  const chip = job.waiting
    ? { icon: CloudUpload, tone: 'amber' as const }
    : done
      ? { icon: Check, tone: 'green' as const }
      : { icon: Smartphone, tone: 'accent' as const }

  return (
    <PressableScale
      testID={`job-${job.id}`}
      accessibilityRole="button"
      accessibilityLabel={[
        spoken.before,
        title,
        ...spoken.after,
        ...issues.map((i) => ISSUE_META[i].name),
        state,
      ]
        .filter(Boolean)
        .join(', ')}
      kind="card"
      haptic="tap"
      onPress={() => onPress(job)}
      style={(pressed) => [
        styles.row,
        flat
          ? { backgroundColor: colors.surface, borderWidth: size.hairline, borderColor: colors.separator }
          : level.raised,
        {
          minHeight: size.key + space.xxl,
          gap: space.md,
          padding: space.lg,
          borderRadius: radius.card - space.xs,
        },
        pressed && { backgroundColor: colors.sunken },
      ]}
    >
      <View style={[styles.when, { width: column }]}>
        {when.top ? (
          <Text variant="numeralSmall" maxFontSizeMultiplier={1.3} style={styles.center}>
            {when.top}
          </Text>
        ) : null}
        <Text variant="caption" color="inkSubtle" maxFontSizeMultiplier={1.3} style={styles.center}>
          {when.bottom}
        </Text>
      </View>
      <View style={[styles.rule, { width: size.hairline, backgroundColor: colors.separator }]} />
      <View style={[styles.text, { gap: space.xxs }]}>
        <Text variant="bodyStrong">{title}</Text>
        {address ? (
          <Text variant="label" color="inkMuted" numberOfLines={1}>
            {address}
          </Text>
        ) : null}
        {state || issues.length ? (
          <View style={[styles.chips, { gap: gap.row, paddingTop: space.xs }]}>
            {state ? <StatusChip label={state} icon={chip.icon} tone={chip.tone} /> : null}
            {issues.map((issue) => (
              <StatusChip key={issue} label={ISSUE_META[issue].name} icon={ISSUE_META[issue].icon} tone={issue} />
            ))}
          </View>
        ) : null}
      </View>
      {done ? (
        <View
          testID={`job-${job.id}-submitted`}
          style={[
            styles.tick,
            {
              width: size.status,
              height: size.status,
              borderRadius: radius.pill,
              backgroundColor: colors.tone.green.solid,
            },
          ]}
        >
          <Check size={size.icon.sm} color={colors.scrimInk} strokeWidth={3} />
        </View>
      ) : (
        <ChevronRight size={size.icon.chevron} color={colors.chevron} />
      )}
    </PressableScale>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  when: { alignItems: 'center' },
  center: { textAlign: 'center' },
  rule: { alignSelf: 'stretch' },
  text: { flex: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap' },
  tick: { alignItems: 'center', justifyContent: 'center' },
})
