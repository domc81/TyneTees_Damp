// "Check these": one card for each thing heard. Nothing is written until Add.
import type { CaptureRoom } from '@core'
import { useEffect, useRef, useState } from 'react'
import { View } from 'react-native'
import Animated, { FadeIn, FadeInDown, FadeOutUp, LinearTransition } from 'react-native-reanimated'
import { Button, CountChip, Sheet, Text, useToast } from '@/components/ui'
import type { PendingProposal } from '@/lib/talk'
import { useMotion, useTheme } from '@/theme'
import { ProposalCard } from './ProposalCard'

const GROUPS = [
  { title: 'Readings', kinds: ['reading'] },
  { title: 'What you saw', kinds: ['wall_issue', 'finding'] },
  { title: 'Works', kinds: ['work'] },
  { title: 'Notes', kinds: ['note'] },
]

type Props = {
  visible: boolean
  onClose: () => void
  proposals: PendingProposal[]
  accept: (ids: string[]) => Promise<{ added: number; skipped: number }>
  dismiss: (ids: string[]) => Promise<void>
  room?: CaptureRoom
  place: string
}

export function ProposalSheet({ visible, onClose, proposals, accept, dismiss, room, place }: Props) {
  const toast = useToast()
  const motion = useMotion()
  const { space, gap } = useTheme()
  const [marked, setMarked] = useState<string[]>([])
  const added = useRef(0)
  const handled = useRef(new Set<string>())
  const latest = useRef(proposals)
  useEffect(() => {
    latest.current = proposals
  })
  useEffect(() => {
    if (!visible) return
    added.current = 0
    handled.current = new Set()
  }, [visible])

  const settle = (ids: string[]) => {
    ids.forEach((id) => handled.current.add(id))
    if (latest.current.some((p) => !handled.current.has(p.id))) return false
    onClose()
    return true
  }
  const failed = (ids: string[]) => {
    setMarked((all) => all.filter((id) => !ids.includes(id)))
    toast.show({ message: 'That could not be saved. Please try again.', tone: 'error' })
  }

  const add = async (ids: string[]) => {
    const fresh = ids.filter((id) => !marked.includes(id))
    if (!fresh.length) return
    setMarked((all) => [...all, ...fresh])
    let result
    try {
      result = await accept(fresh)
    } catch {
      return failed(fresh)
    }
    added.current += result.added
    const done = settle(fresh)
    const skipped = result.skipped
      ? `${result.skipped} could not be added because the room has changed.`
      : undefined
    const summary = done && added.current ? `${added.current} added to ${place}` : undefined
    const message = [summary, skipped].filter(Boolean).join('. ')
    if (message) toast.show({ message, tone: skipped ? 'neutral' : 'success' })
  }

  const notThis = async (id: string) => {
    try {
      await dismiss([id])
    } catch {
      return failed([id])
    }
    if (settle([id]) && added.current) toast.show({ message: `${added.current} added to ${place}`, tone: 'success' })
  }

  const all = proposals.length > 2
  const groups = GROUPS.map((g) => ({ ...g, items: proposals.filter((p) => g.kinds.includes(p.proposal.kind)) })).filter(
    (g) => g.items.length
  )
  let dealt = 0

  return (
    <Sheet
      visible={visible && proposals.length > 0}
      onClose={onClose}
      title="Check these"
      titleRight={<CountChip label={String(proposals.length)} />}
      testID="proposals"
      footer={
        all ? (
          <Button label="Add all" testID="proposals-add-all" onPress={() => add(proposals.map((p) => p.id))} />
        ) : (
          <Button label="Done" variant="outline" testID="proposals-done" onPress={onClose} />
        )
      }
    >
      {groups.map((group) => (
        <View key={group.title} style={{ gap: gap.row }}>
          {groups.length > 1 ? (
            <Text variant="overline" color="inkMuted" accessibilityRole="header" style={{ paddingTop: space.xs }}>
              {group.title}
            </Text>
          ) : null}
          {group.items.map((item) => {
            const delay = Math.min(dealt++, 6) * motion.duration.deal
            return (
              <Animated.View
                key={item.id}
                collapsable={false}
                entering={
                  motion.reduced
                    ? FadeIn.duration(motion.duration.fast)
                    : FadeInDown.delay(delay)
                        .duration(motion.duration.enter)
                        .withInitialValues({ transform: [{ translateY: motion.rise }] })
                }
                exiting={motion.reduced ? undefined : FadeOutUp.duration(motion.duration.base)}
                layout={motion.reduced ? undefined : LinearTransition.duration(motion.duration.base)}
              >
                <ProposalCard
                  item={item}
                  room={room}
                  added={marked.includes(item.id)}
                  onAdd={() => add([item.id])}
                  onDismiss={() => notThis(item.id)}
                />
              </Animated.View>
            )
          })}
        </View>
      ))}
    </Sheet>
  )
}
