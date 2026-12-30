import type { CheckItem } from '@core'
import { Redirect, router } from 'expo-router'
import { ChevronRight, Sparkles } from 'lucide-react-native'
import { useRef, useState } from 'react'
import { ScrollView, StyleSheet, View } from 'react-native'
import { CheckRow } from '@/components/check/CheckRows'
import { Extras } from '@/components/check/Extras'
import { CHECK_GROUPS, counts, groupOf, things } from '@/components/check/model'
import { QuoteList } from '@/components/check/QuoteList'
import { SecondLook } from '@/components/check/SecondLook'
import { useUpdate } from '@/components/capture/useUpdate'
import { Group } from '@/components/survey/Group'
import { suggestions } from '@/components/talk/PendingRow'
import {
  Button,
  Card,
  CountChip,
  PressableScale,
  ProgressRing,
  Screen,
  SkeletonCard,
  StatStrip,
  Text,
  useToast,
} from '@/components/ui'
import { useSurvey, useSyncStatus } from '@/lib/app'
import { blockers, warnings } from '@/lib/stages'
import { usePendingProposals } from '@/lib/talk'
import { useMotion, useTheme } from '@/theme'
import { stageFrame } from './stageFrame'

export function Check({ id }: { id: string }) {
  const { capture, photos, stages, loading, save, submission, readOnly, submit } = useSurvey(id)
  const { state: sync } = useSyncStatus()
  const { space, size, gap } = useTheme()
  const { reduced } = useMotion()
  const toast = useToast()
  const update = useUpdate(save)
  const pending = usePendingProposals(id)
  const [tried, setTried] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const pressed = useRef(false)
  const scroll = useRef<ScrollView>(null)
  const list = useRef<View>(null)

  // While this screen is the one submitting, it leaves for the moment by itself
  if (readOnly && !submitting) return <Redirect href={{ pathname: '/survey/[id]/sent', params: { id } }} />

  const frame = stageFrame(stages, 'check')
  if (!capture) {
    return (
      <Screen title="Check & submit" {...frame}>
        {loading ? <SkeletonCard /> : <Text color="inkMuted">This survey is not on this phone yet.</Text>}
      </Screen>
    )
  }

  const rejected = submission.state === 'rejected'
  const local = blockers(stages)
  const server = rejected ? submission.checks.filter((c) => c.severity === 'block') : []
  const mine = local.filter((c) => !server.some((s) => s.id === c.id))
  const left = server.length + mine.length
  const known = warnings(stages)
  const warns = [
    ...known,
    ...(rejected ? submission.checks : []).filter((c) => c.severity === 'warn' && !known.some((k) => k.id === c.id)),
  ]
  const before = stages.filter((s) => s.id !== 'check')
  const done = before.filter((s) => s.state === 'done').length
  // A server check can be outstanding with every stage done: the ring must not close then
  const shownDone = left ? Math.min(done, before.length - 1) : before.length
  const marked = tried || rejected
  // Suggestions not yet looked at: worth a mention, never in the way of submitting
  const waiting = pending.flatMap(({ roomId, count }) => {
    const room = capture.rooms.find((r) => r.id === roomId)
    return count && (!roomId || room) ? [{ roomId, count, place: room?.name ?? 'Whole property' }] : []
  })

  const row = (check: CheckItem, kind: 'todo' | 'blocked' | 'warn') => (
    <CheckRow key={check.id} surveyId={id} capture={capture} check={check} kind={kind} />
  )

  const show = () => {
    setTried(true)
    // getInnerViewRef is on the instance but missing from the types
    const inner = (scroll.current as unknown as { getInnerViewRef?: () => View | null } | null)?.getInnerViewRef?.()
    if (!inner) return
    list.current?.measureLayout?.(inner, (_x, y) =>
      scroll.current?.scrollTo({ y: Math.max(0, y - gap.group), animated: !reduced })
    )
  }

  const send = async () => {
    if (pressed.current) return
    pressed.current = true
    setSubmitting(true)
    try {
      await submit()
      router.replace({ pathname: '/survey/[id]/sent', params: { id, moment: '1' } })
    } catch {
      pressed.current = false
      setSubmitting(false)
      toast.show({ message: 'That was not submitted. Check the phone has free space.', tone: 'error' })
    }
  }

  return (
    <Screen
      testID="check-screen"
      title="Check & submit"
      {...frame}
      scrollRef={scroll}
      footer={
        <>
          {left ? (
            <PressableScale
              testID="things-left"
              accessibilityRole="button"
              accessibilityLabel={`${things(left)}. Show them`}
              kind="none"
              haptic="tap"
              onPress={show}
              style={[styles.centre, { minHeight: size.targetSm, gap: space.sm }]}
            >
              <Text variant="bodyStrong" color={marked ? 'red' : 'ink'}>
                {things(left)}
              </Text>
              <Text variant="label" color="accentInk">
                Show me
              </Text>
            </PressableScale>
          ) : null}
          <Button testID="submit" label="Submit survey" disabled={!!left} loading={submitting} onPress={send} />
          {sync === 'offline' ? (
            <Text variant="caption" color="inkMuted" style={styles.text}>
              It will send when you have signal.
            </Text>
          ) : null}
        </>
      }
    >
      {server.length ? (
        <Card testID="server-checks" tone="red" padding="none" style={{ gap: 0 }}>
          <Text variant="heading" accessibilityRole="header" style={{ padding: space.lg }}>
            The office system found something else to finish
          </Text>
          {server.map((c) => row(c, 'blocked'))}
        </Card>
      ) : null}
      <Card testID="check-ring-card">
        <View style={[styles.row, { gap: space.xl }]}>
          <ProgressRing
            testID="check-ring"
            done={shownDone}
            total={before.length}
            centre={{ value: left, unit: 'left', label: left ? things(left) : 'Nothing left' }}
          />
          <View style={[styles.fill, { gap: space.xs }]}>
            <Text variant="heading">{left ? things(left) : 'Ready to send'}</Text>
            <Text variant="label" color="inkMuted">
              {left ? 'Tap a line to go straight to it.' : 'Everything needed is here.'}
            </Text>
          </View>
        </View>
      </Card>
      {mine.length || warns.length || waiting.length ? (
        <View ref={list} collapsable={false} style={{ gap: gap.group }}>
          {CHECK_GROUPS.map((group) => {
            const rows = mine.filter((c) => groupOf(id, c, capture) === group.id)
            return rows.length ? (
              <Group
                key={group.id}
                title={group.title}
                trailing={<CountChip label={`${rows.length} left`} alert={marked} />}
              >
                {rows.map((c) => row(c, marked ? 'blocked' : 'todo'))}
              </Group>
            ) : null
          })}
          {warns.length || waiting.length ? (
            <Group title="Worth checking">
              {warns.map((c) => row(c, 'warn'))}
              {waiting.map((w) => (
                <PendingLine key={w.roomId ?? 'whole'} surveyId={id} {...w} />
              ))}
            </Group>
          ) : null}
        </View>
      ) : null}
      <SecondLook surveyId={id} capture={capture} />
      <QuoteList capture={capture} title="What will be quoted" />
      <Extras capture={capture} update={update} />
      <View style={{ gap: space.md }}>
        <Text variant="heading" accessibilityRole="header">
          What will be sent
        </Text>
        <StatStrip items={counts(capture, photos)} />
      </View>
    </Screen>
  )
}

function PendingLine({ surveyId, roomId, count, place }: { surveyId: string; roomId?: string; count: number; place: string }) {
  const { colors, space, size } = useTheme()
  const label = `${place}: ${suggestions(count)}`
  return (
    <PressableScale
      testID={`check-suggestions-${roomId ?? 'whole'}`}
      accessibilityRole="button"
      accessibilityLabel={label}
      haptic="tap"
      onPress={() =>
        router.push(
          roomId
            ? { pathname: '/survey/[id]/room/[roomId]', params: { id: surveyId, roomId } }
            : { pathname: '/survey/[id]/[stage]', params: { id: surveyId, stage: 'whole' } }
        )
      }
      style={[styles.line, { minHeight: size.targetSm, gap: space.md, paddingHorizontal: space.lg }]}
    >
      <Sparkles size={size.icon.md} color={colors.accentInk} />
      <Text style={styles.fill}>{label}</Text>
      <ChevronRight size={size.icon.chevron} color={colors.inkMuted} />
    </PressableScale>
  )
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'center' },
  row: { flexDirection: 'row', alignItems: 'center' },
  centre: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center' },
  text: { textAlign: 'center' },
  fill: { flex: 1 },
})
