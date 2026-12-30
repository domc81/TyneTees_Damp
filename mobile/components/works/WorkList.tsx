import type { CaptureRoom, ItemView } from '@core'
import { useRef, useState, type ReactNode, type RefObject } from 'react'
import { StyleSheet, View, useWindowDimensions, type ScrollView } from 'react-native'
import { Card, PressableScale, SwitchCard, SwitchTrack, Text } from '@/components/ui'
import { useTheme } from '@/theme'
import type { WorkActions } from './useWorkActions'
import { WorkBody } from './WorkBody'

export type Focus = { item?: string; field?: string; scrollRef: RefObject<ScrollView | null> }

export type WorkListProps = {
  views: ItemView[]
  actions: WorkActions
  surveyId: string
  room?: CaptureRoom
  focus: Focus
  /** Headings for the items that are off, in the order they should appear */
  groupOf: (view: ItemView) => string
  /** Why this item will not be charged */
  warning?: (view: ItemView) => string | undefined
  /** The first item still needing an answer */
  flag?: string
}

/** Marks the next card that needs an answer. */
export function Flag() {
  const { colors, space, radius } = useTheme()
  return (
    <View
      testID="first-needed"
      pointerEvents="none"
      style={[
        styles.flag,
        { top: space.lg, bottom: space.lg, width: space.xs, borderRadius: radius.pill, backgroundColor: colors.accent },
      ]}
    />
  )
}

/** Scrolls a linked item to a third of the way down, once. */
function Target({ id, focus, flag, children }: { id: string; focus: Focus; flag?: string; children: ReactNode }) {
  const view = useRef<View>(null)
  const done = useRef(false)
  const { height } = useWindowDimensions()
  return (
    <View
      ref={view}
      collapsable={false}
      onLayout={() => {
        if (id !== focus.item || done.current) return
        done.current = true
        view.current?.measureInWindow?.((_x, y) =>
          focus.scrollRef.current?.scrollTo({ y: Math.max(0, y - height * 0.3), animated: true })
        )
      }}
    >
      {children}
      {flag === id ? <Flag /> : null}
    </View>
  )
}

/**
 * What was on when the screen opened (and anything already following from it)
 * sits on top as open cards; the rest are switch rows, one card per group. Membership is
 * fixed on arrival, so a row switched on opens where it is, under the thumb.
 */
export function WorkList({ views, actions, surveyId, room, focus, groupOf, warning, flag }: WorkListProps) {
  const { colors, space, gap, size, radius } = useTheme()
  const [top] = useState(() => new Set(views.filter((v) => v.active && !v.followUp).map((v) => v.item.id)))
  const [followed] = useState(() => new Set(views.filter((v) => v.followUp).map((v) => v.item.id)))
  const cards = views.filter((v) => top.has(v.item.id))
  const follow = views.filter((v) => v.followUp)
  const rows = views.filter((v) => !top.has(v.item.id) && !v.followUp)
  const groups = [...new Set(rows.map(groupOf))]

  const body = (view: ItemView) => (
    <WorkBody
      view={view}
      actions={actions}
      surveyId={surveyId}
      room={room}
      focusField={view.item.id === focus.item ? focus.field : undefined}
    />
  )
  const notCharged = (view: ItemView) => {
    const text = warning?.(view)
    return text ? (
      <Text variant="label" color="inkMuted" testID={`warning-${view.item.id}`}>
        {text}
      </Text>
    ) : null
  }
  const kept = (view: ItemView) => (view.kept ? 'Your figures are kept' : undefined)
  const followCard = (view: ItemView) => (
    <Target key={view.item.id} id={view.item.id} focus={focus} flag={flag}>
      <Card testID={`work-${view.item.id}`}>
        <View style={{ gap: space.md }}>
          <View style={{ gap: space.xxs }}>
            <Text variant="bodyStrong">{view.item.label}</Text>
            <Text variant="label" color="inkMuted">
              {view.item.help}
            </Text>
          </View>
          {body(view)}
        </View>
      </Card>
    </Target>
  )

  return (
    <View style={{ gap: gap.group }}>
      {cards.map((view) => (
        <Target key={view.item.id} id={view.item.id} focus={focus} flag={flag}>
          <SwitchCard
            testID={`switch-${view.item.id}`}
            title={view.item.label}
            description={view.item.help}
            value={view.active}
            onValueChange={(on) => actions.toggle(view, on)}
            offSummary={kept(view)}
          >
            {notCharged(view)}
            {body(view)}
          </SwitchCard>
        </Target>
      ))}
      {follow.filter((v) => followed.has(v.item.id)).map(followCard)}
      {groups.map((group) => (
        <View key={group} style={{ gap: space.sm }}>
          <Text variant="overline" color="inkMuted" accessibilityRole="header">
            {group}
          </Text>
          <Card padding="none">
            {rows
              .filter((v) => groupOf(v) === group)
              .map((view, i) => (
                <Target key={view.item.id} id={view.item.id} focus={focus} flag={flag}>
                  <View style={i ? { borderTopWidth: size.hairline, borderTopColor: colors.separator } : undefined}>
                    <PressableScale
                      testID={`switch-${view.item.id}`}
                      kind="none"
                      haptic="select"
                      accessibilityRole="switch"
                      accessibilityLabel={view.item.label}
                      accessibilityHint={view.item.help}
                      accessibilityState={{ checked: view.active }}
                      onPress={() => actions.toggle(view, !view.active)}
                      style={(pressed) => [
                        styles.row,
                        {
                          minHeight: size.switchRow,
                          padding: space.lg,
                          gap: space.md,
                          borderRadius: radius.lg,
                          backgroundColor: pressed ? colors.pressWash : 'transparent',
                        },
                      ]}
                    >
                      <View style={[styles.grow, { gap: space.xxs }]}>
                        <Text variant="bodyStrong" color={view.active ? 'accentInk' : 'ink'}>
                          {view.item.label}
                        </Text>
                        <Text variant="caption" color="inkMuted">
                          {view.item.help}
                        </Text>
                        {kept(view) ? (
                          <Text variant="caption" color="accentInk">
                            {kept(view)}
                          </Text>
                        ) : null}
                      </View>
                      <SwitchTrack value={view.active} />
                    </PressableScale>
                    {view.active ? (
                      <View style={{ paddingHorizontal: space.lg, paddingBottom: space.lg, gap: space.md }}>
                        {notCharged(view)}
                        {body(view)}
                      </View>
                    ) : null}
                  </View>
                </Target>
              ))}
          </Card>
        </View>
      ))}
      {/* Ones that appear while here go underneath, so no row moves under the thumb */}
      {follow.filter((v) => !followed.has(v.item.id)).map(followCard)}
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  grow: { flex: 1 },
  flag: { position: 'absolute', left: 0 },
})
