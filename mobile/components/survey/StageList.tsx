import { ChevronRight } from 'lucide-react-native'
import { StyleSheet, View } from 'react-native'
import { Card, CountChip, PressableScale, Rail, Text, TimelineNode, type NodeState } from '@/components/ui'
import { nextStage, type Stage, type StageId, type StageState } from '@/lib/stages'
import { alpha, useTheme } from '@/theme'

const SPOKEN: Record<StageState, string> = { todo: 'not started', started: 'started', done: 'done' }

// Property is the one stage whose things to do are a fixed number: a photo and three answers.
// The others have no known total, so a part-done ring shows half.
const share = (stage: Stage, left: number) => (stage.id === 'property' ? (4 - left) / 4 : 0.5)

/** Five stages on one line: any order, the line shows how far the work has got. */
export function StageList({ stages, onPress }: { stages: Stage[]; onPress: (id: StageId) => void }) {
  const { colors, radius, space, size } = useTheme()
  const current = nextStage(stages)?.id
  return (
    <Card padding="none" style={[styles.flush, { paddingVertical: space.sm }]}>
      {stages.map((stage, i) => {
        const here = stage.id === current
        const state: NodeState = stage.state === 'done' ? 'done' : here ? 'current' : stage.state
        const left = stage.state === 'done' ? 0 : stage.outstanding.filter((c) => c.severity === 'block').length
        return (
          <PressableScale
            key={stage.id}
            testID={`stage-${stage.id}`}
            accessibilityRole="button"
            accessibilityLabel={`${stage.title}, ${SPOKEN[stage.state]}, ${stage.summary}`}
            kind="none"
            haptic="tap"
            onPress={() => onPress(stage.id)}
            style={(pressed) => [
              styles.row,
              {
                minHeight: size.traffic,
                gap: space.md,
                paddingHorizontal: space.lg,
                backgroundColor: pressed ? colors.sunken : 'transparent',
              },
            ]}
          >
            {here ? (
              <View
                pointerEvents="none"
                style={[
                  styles.here,
                  {
                    left: space.sm,
                    right: space.sm,
                    top: space.xxs,
                    bottom: space.xxs,
                    borderRadius: radius.lg,
                    backgroundColor: alpha(colors.accentSoft, 0.5),
                  },
                ]}
              />
            ) : null}
            <View style={[styles.rail, { width: size.node.halo, gap: space.sm }]}>
              {i > 0 ? <Rail done={stages[i - 1].state === 'done'} /> : <View style={styles.fill} />}
              <TimelineNode testID={`node-${stage.id}`} state={state} number={i + 1} progress={share(stage, left)} />
              {i < stages.length - 1 ? <Rail done={stage.state === 'done'} /> : <View style={styles.fill} />}
            </View>
            <View style={[styles.text, { paddingVertical: space.md, gap: space.xxs }]}>
              <Text variant="bodyStrong">{stage.title}</Text>
              <Text variant="label" color={stage.state === 'done' ? 'green' : 'inkMuted'}>
                {stage.summary}
              </Text>
            </View>
            <View style={[styles.end, { gap: space.sm }]}>
              {left ? <CountChip label={`${left} left`} /> : null}
              <ChevronRight size={size.icon.chevron} color={colors.chevron} />
            </View>
          </PressableScale>
        )
      })}
    </Card>
  )
}

const styles = StyleSheet.create({
  flush: { gap: 0 },
  row: { flexDirection: 'row', alignItems: 'stretch' },
  here: { position: 'absolute' },
  rail: { alignItems: 'center' },
  fill: { flex: 1 },
  text: { flex: 1, justifyContent: 'center' },
  end: { flexDirection: 'row', alignItems: 'center' },
})
