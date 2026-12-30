import type { CaptureV2, CheckItem } from '@core'
import { router } from 'expo-router'
import { ChevronRight, OctagonAlert, TriangleAlert } from 'lucide-react-native'
import { StyleSheet, View } from 'react-native'
import { PressableScale, Text } from '@/components/ui'
import { useTheme } from '@/theme'
import { checkHref } from './target'

export type RowKind = 'todo' | 'blocked' | 'warn'

const SPOKEN: Record<RowKind, string> = { todo: 'Still to do', blocked: 'Needed to submit', warn: 'Worth checking' }

/** One thing to put right; a tap goes to the place. To-dos are not red until a submit has been tried. */
export function CheckRow({
  surveyId,
  capture,
  check,
  kind,
}: {
  surveyId: string
  capture: CaptureV2
  check: CheckItem
  kind: RowKind
}) {
  const { colors, radius, space, size } = useTheme()
  const ring = space.lg
  return (
    <PressableScale
      testID={`check-${check.id}`}
      accessibilityRole="button"
      accessibilityLabel={`${SPOKEN[kind]}. ${check.message}`}
      kind="none"
      haptic="tap"
      onPress={() => router.push(checkHref(surveyId, check, capture))}
      style={(pressed) => [
        styles.row,
        { gap: space.md, padding: space.lg, minHeight: size.target },
        pressed && { backgroundColor: colors.sunken },
      ]}
    >
      <View testID={`mark-${kind}`} style={[styles.mark, { width: size.icon.md }]}>
        {kind === 'blocked' ? (
          <OctagonAlert size={size.icon.md} color={colors.tone.red.solid} />
        ) : kind === 'warn' ? (
          <TriangleAlert size={size.icon.md} color={colors.tone.amber.solid} />
        ) : (
          <View
            style={{
              width: ring,
              height: ring,
              borderRadius: radius.pill,
              borderWidth: size.stroke,
              borderColor: colors.faint,
            }}
          />
        )}
      </View>
      <View style={[styles.fill, { gap: space.xxs }]}>
        <Text>{check.message}</Text>
        {kind === 'blocked' ? (
          <Text variant="caption" color="red">
            Needed to submit
          </Text>
        ) : null}
      </View>
      <ChevronRight size={size.icon.chevron} color={colors.chevron} />
    </PressableScale>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  mark: { alignItems: 'center' },
  fill: { flex: 1 },
})
