import { Check, ChevronRight } from 'lucide-react-native'
import { Pressable, StyleSheet, View } from 'react-native'
import { Card, haptics, Text } from '@/components/ui'
import type { Stage, StageId, StageState } from '@/lib/stages'
import { useTheme } from '@/theme'

const SPOKEN: Record<StageState, string> = { todo: 'not started', started: 'started', done: 'done' }

function Node({ state }: { state: StageState }) {
  const { colors, radius, space, size } = useTheme()
  const box = { width: size.icon.xl, height: size.icon.xl, borderRadius: radius.pill }
  return (
    <View
      style={[
        styles.node,
        box,
        state === 'done'
          ? { backgroundColor: colors.accent }
          : { borderWidth: size.stroke, borderColor: state === 'started' ? colors.accent : colors.inkMuted },
      ]}
    >
      {state === 'done' ? <Check size={size.icon.sm} color={colors.onAccent} strokeWidth={3} /> : null}
      {state === 'started' ? (
        <View
          style={{ width: space.md, height: space.md, borderRadius: radius.pill, backgroundColor: colors.accent }}
        />
      ) : null}
    </View>
  )
}

/** Five stages on one line: any order, the line shows how far the work has got. */
export function StageList({ stages, onPress }: { stages: Stage[]; onPress: (id: StageId) => void }) {
  const { colors, space, size } = useTheme()
  const segment = (from: Stage | undefined) => ({
    flex: 1,
    width: size.stroke,
    backgroundColor: !from ? 'transparent' : from.state === 'done' ? colors.accent : colors.separator,
  })
  return (
    <Card padding="none" style={styles.flush}>
      {stages.map((stage, i) => (
        <Pressable
          key={stage.id}
          testID={`stage-${stage.id}`}
          accessibilityRole="button"
          accessibilityLabel={`${stage.title}, ${SPOKEN[stage.state]}, ${stage.summary}`}
          onPress={() => {
            haptics.tap()
            onPress(stage.id)
          }}
          style={({ pressed }) => [
            styles.row,
            {
              minHeight: size.key + space.sm,
              gap: space.lg,
              paddingHorizontal: space.lg,
              backgroundColor: pressed ? colors.sunken : 'transparent',
            },
          ]}
        >
          <View style={styles.rail}>
            <View style={segment(stages[i - 1])} />
            <Node state={stage.state} />
            <View style={segment(i < stages.length - 1 ? stage : undefined)} />
          </View>
          <View style={[styles.text, { paddingVertical: space.md, gap: space.xxs }]}>
            <Text variant="bodyStrong">{stage.title}</Text>
            <Text variant="label" color="inkMuted">
              {stage.summary}
            </Text>
          </View>
          <View style={styles.chevron}>
            <ChevronRight size={size.icon.md} color={colors.inkMuted} />
          </View>
        </Pressable>
      ))}
    </Card>
  )
}

const styles = StyleSheet.create({
  flush: { gap: 0 },
  row: { flexDirection: 'row', alignItems: 'stretch' },
  rail: { alignItems: 'center' },
  node: { alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, justifyContent: 'center' },
  chevron: { justifyContent: 'center' },
})
