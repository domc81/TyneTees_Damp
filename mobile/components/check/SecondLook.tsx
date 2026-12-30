// Optional suggestions about gaps. Held in memory only, and never part of what stops submitting.
import type { CaptureV2 } from '@core'
import { router } from 'expo-router'
import { ChevronRight, Sparkles } from 'lucide-react-native'
import { useEffect, useRef, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { Button, Card, PressableScale, Text, useToast } from '@/components/ui'
import { useAssistant } from '@/lib/talk'
import { useTheme } from '@/theme'

type Note = { text: string; roomId?: string }

export function SecondLook({ surveyId, capture }: { surveyId: string; capture: CaptureV2 }) {
  const { review } = useAssistant(surveyId)
  const toast = useToast()
  const { colors, space, size } = useTheme()
  const [result, setResult] = useState<{ notes: Note[]; of: string }>()
  const [loading, setLoading] = useState(false)
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])
  const stale = !!result && result.of !== JSON.stringify(capture)

  const look = async () => {
    const of = JSON.stringify(capture)
    setLoading(true)
    const reply = await review().catch(() => ({ ok: false as const, reason: 'unavailable' as const }))
    if (!mounted.current) return
    setLoading(false)
    if (reply.ok) return setResult({ notes: reply.notes, of })
    toast.show({
      message:
        reply.reason === 'offline'
          ? 'No signal. A second look needs a connection.'
          : 'A second look is not available just now.',
    })
  }

  return (
    <Card testID="second-look" style={{ gap: space.md }}>
      <View style={{ gap: space.xs }}>
        <Text variant="heading" accessibilityRole="header">
          A second look
        </Text>
        <Text variant="label" color="inkMuted">
          Optional. Suggestions about gaps, not a check you have to pass.
        </Text>
      </View>
      {stale ? (
        <Text variant="label" color="amber" accessibilityLiveRegion="polite">
          Your answers have changed since
        </Text>
      ) : null}
      {result?.notes.map((note, i) => {
        const room = capture.rooms.find((r) => r.id === note.roomId)
        const body = (
          <>
            <Sparkles size={size.icon.md} color={colors.accentInk} />
            <View style={styles.fill}>
              {room ? (
                <Text variant="caption" color="inkMuted">
                  {room.name}
                </Text>
              ) : null}
              <Text>{note.text}</Text>
            </View>
          </>
        )
        const style = [styles.note, { gap: space.md, minHeight: size.targetSm, paddingVertical: space.xs }]
        return room ? (
          <PressableScale
            key={i}
            testID={`second-look-note-${i}`}
            accessibilityRole="button"
            accessibilityLabel={`${room.name}. ${note.text}`}
            haptic="tap"
            onPress={() => router.push({ pathname: '/survey/[id]/room/[roomId]', params: { id: surveyId, roomId: room.id } })}
            style={style}
          >
            {body}
            <ChevronRight size={size.icon.chevron} color={colors.inkMuted} />
          </PressableScale>
        ) : (
          <View key={i} testID={`second-look-note-${i}`} style={style}>
            {body}
          </View>
        )
      })}
      {result && !result.notes.length ? <Text>Nothing stood out.</Text> : null}
      {!result || stale || loading ? (
        <Button
          label={result ? 'Look again' : 'Have a look'}
          variant="secondary"
          loading={loading}
          onPress={look}
          testID="second-look-button"
        />
      ) : null}
    </Card>
  )
}

const styles = StyleSheet.create({ note: { flexDirection: 'row', alignItems: 'center' }, fill: { flex: 1 } })
