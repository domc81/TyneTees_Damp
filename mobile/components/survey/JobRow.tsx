import { Check, ChevronRight } from 'lucide-react-native'
import { Pressable, StyleSheet, View } from 'react-native'
import { haptics, Text } from '@/components/ui'
import type { JobEntry } from '@/lib/repo'
import { useTheme } from '@/theme'

export type JobRowProps = {
  job: JobEntry
  title: string
  lines: (string | null | undefined)[]
  /** Left column, for lists ordered by time */
  time?: string
  state?: string | null
  done?: boolean
  onPress: (job: JobEntry) => void
}

export function JobRow({ job, title, lines, time, state, done, onPress }: JobRowProps) {
  const { colors, space, size } = useTheme()
  const shown = lines.filter(Boolean) as string[]
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[time, title, ...shown, state].filter(Boolean).join(', ')}
      onPress={() => {
        haptics.tap()
        onPress(job)
      }}
      style={({ pressed }) => [
        styles.row,
        {
          minHeight: size.key + space.sm,
          gap: space.md,
          padding: space.lg,
          backgroundColor: pressed ? colors.sunken : 'transparent',
        },
      ]}
    >
      {time ? (
        <Text variant="numeralSmall" color={done ? 'inkMuted' : 'ink'} style={{ width: size.key + space.lg }}>
          {time}
        </Text>
      ) : null}
      <View style={[styles.text, { gap: space.xxs }]}>
        <Text variant="bodyStrong" color={done ? 'inkMuted' : 'ink'}>
          {title}
        </Text>
        {shown.map((line, i) => (
          <Text key={i} variant="label" color="inkMuted" numberOfLines={1}>
            {line}
          </Text>
        ))}
        {state ? (
          <View style={[styles.state, { gap: space.xs }]}>
            {done ? <Check size={size.icon.sm} color={colors.inkMuted} /> : null}
            <Text variant="caption" color={job.waiting ? 'amber' : 'inkMuted'}>
              {state}
            </Text>
          </View>
        ) : null}
      </View>
      <ChevronRight size={size.icon.md} color={colors.inkMuted} />
    </Pressable>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  text: { flex: 1 },
  state: { flexDirection: 'row', alignItems: 'center' },
})
