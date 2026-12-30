// Talking a room through: one provider per screen holds the recording, so only the
// button, tray, row and sheet redraw as the level moves.
import type { CaptureRoom } from '@core'
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { haptics, useOptionalNavigation, useToast } from '@/components/ui'
import { useTalk } from '@/lib/talk'
import { ProposalSheet } from './ProposalSheet'

/** Shorter than this is a tap, which leaves the microphone on until tapped again. */
const TAP_MS = 350
/** A tap whose microphone took this long to start was interrupted, by the permission question say. */
const INTERRUPTED_MS = 1000

type Press = { at: number; started: boolean; released?: 'tap' | 'hold' }

type TalkState = ReturnType<typeof useTalkController>

const Context = createContext<TalkState | null>(null)

export function useTalkScreen() {
  const state = useContext(Context)
  if (!state) throw new Error('Talk parts need a TalkProvider')
  return state
}

function useTalkController(surveyId: string, roomId: string | undefined) {
  const talk = useTalk(surveyId, roomId)
  const toast = useToast()
  const [held, setHeld] = useState(false)
  const [blocked, setBlocked] = useState<'denied' | 'blocked'>()
  const [closed, setClosed] = useState<string>()
  const [open, setOpen] = useState(false)
  // The suggestions there were when talking began: anything new opens the sheet
  const [before, setBefore] = useState<Set<string>>()
  const press = useRef<Press>(undefined)
  const finishing = useRef(false)
  const releasedAt = useRef(0)
  const mounted = useRef(true)
  const api = useRef(talk)
  useEffect(() => {
    api.current = talk
  })
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  const { phase, proposals } = talk
  const ids = () => new Set(proposals.map((p) => p.id))
  if (closed && closed !== phase) setClosed(undefined)
  if (!before && phase === 'thinking' && closed !== phase) setBefore(ids())
  if (before && proposals.some((p) => !before.has(p.id))) {
    setBefore(undefined)
    setOpen(true)
  }
  if (open && !proposals.length) setOpen(false)

  const guard = (work: Promise<unknown>) =>
    void work.catch(() =>
      toast.show({ message: 'That could not be saved. Check the phone has free space.', tone: 'error' })
    )
  const finish = () => {
    haptics.commit()
    guard(api.current.stop())
  }
  const cancel = () => guard(api.current.cancel())

  const begin = async (mine: Press) => {
    press.current = mine
    setBlocked(undefined)
    setBefore(ids())
    haptics.commit()
    // A recording nothing was heard in is replaced, so it cannot hold up submitting
    if (api.current.phase === 'empty') guard(api.current.discard())
    const result = await api.current.start().catch(() => 'failed' as const)
    mine.started = true
    if (result !== 'ok') {
      press.current = undefined
      setBefore(undefined)
      if (result === 'failed') toast.show({ message: 'Recording could not start. Try again.', tone: 'error' })
      else setBlocked(result)
      return
    }
    // The finger has gone, or the screen has: never leave the microphone on unnoticed
    const lost = mine.released === 'hold' || (mine.released === 'tap' && Date.now() - mine.at > INTERRUPTED_MS)
    if (lost || !mounted.current) {
      press.current = undefined
      cancel()
      if (mounted.current) toast.show({ message: 'Hold the microphone while you talk, or tap it once.' })
    }
  }

  const busy = () => !!press.current && !press.current.started

  const pressIn = () => {
    if (api.current.phase === 'recording') {
      finishing.current = true
      return
    }
    if (busy()) return
    setHeld(true)
    void begin({ at: Date.now(), started: false })
  }

  const pressOut = () => {
    releasedAt.current = Date.now()
    setHeld(false)
    if (finishing.current) {
      finishing.current = false
      finish()
      return
    }
    const mine = press.current
    if (!mine || mine.released) return
    mine.released = releasedAt.current - mine.at < TAP_MS ? 'tap' : 'hold'
    if (mine.started && mine.released === 'hold') finish()
  }

  // Screen readers and accessibility actions press without a press in or out
  const toggle = () => {
    if (api.current.phase === 'recording') return finish()
    if (!busy()) void begin({ at: Date.now(), started: false, released: 'tap' })
  }
  const activate = () => {
    if (Date.now() - releasedAt.current > TAP_MS) toggle()
  }

  // Moving to another screen ends the recording: it must not carry on out of sight
  const navigation = useOptionalNavigation()
  const onBlur = useRef(finish)
  useEffect(() => {
    onBlur.current = finish
  })
  useEffect(
    () => navigation?.addListener?.('blur', () => api.current.phase === 'recording' && onBlur.current()),
    [navigation]
  )

  return {
    ...talk,
    held,
    blocked,
    closed,
    open,
    pressIn,
    pressOut,
    activate,
    toggle,
    finish,
    cancel,
    guard,
    dismissTray: () => {
      setBlocked(undefined)
      setBefore(undefined)
      setClosed(phase)
    },
    openSheet: () => setOpen(true),
    closeSheet: () => setOpen(false),
  }
}

export function TalkProvider({
  surveyId,
  roomId,
  room,
  children,
}: {
  surveyId: string
  /** Absent for the whole property */
  roomId?: string
  /** For the small plan on cards about a wall */
  room?: CaptureRoom
  children: ReactNode
}) {
  const state = useTalkController(surveyId, roomId)
  return (
    <Context.Provider value={state}>
      {children}
      <ProposalSheet
        visible={state.open}
        onClose={state.closeSheet}
        proposals={state.proposals}
        accept={state.accept}
        dismiss={state.dismiss}
        room={room}
        place={room?.name ?? 'the whole property'}
      />
    </Context.Provider>
  )
}
