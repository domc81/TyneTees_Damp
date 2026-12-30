// Talking and photographing fill the form, always as proposals to accept. Screens use these hooks.
import { useCallback, useEffect, useMemo } from 'react'
import type { Proposal, ProposalText } from '@core'
import { useLive, useServices } from './app'
import type { VoiceTarget } from './types'
import { stable } from './util'

export interface PendingProposal {
  id: string
  proposal: Proposal
  text: ProposalText
}

/**
 * thinking = being typed up or worked out now; waiting = saved, no signal;
 * failed = the recording could not be sent; empty = nothing heard.
 */
export type TalkPhase = 'idle' | 'recording' | 'thinking' | 'waiting' | 'failed' | 'empty'

export type ReadMeterResult =
  | { ok: true; value: number | null; confidence: 'high' | 'low' }
  | { ok: false; reason: 'offline' | 'unavailable' }

export type ReviewResult =
  | { ok: true; notes: { text: string; roomId?: string }[] }
  | { ok: false; reason: 'offline' | 'unavailable' }

export const FALLBACK_MESSAGE = 'Suggestions are not available just now. What you said is in the notes.'

export function useTalk(
  surveyId: string,
  roomId?: string
): {
  phase: TalkPhase
  seconds: number
  /** 0 to 1, only while recording. */
  level: number
  start(): Promise<'ok' | 'denied' | 'blocked' | 'failed'>
  stop(): Promise<void>
  cancel(): Promise<void>
  /** For failed or empty. */
  retry(): Promise<void>
  discard(): Promise<void>
  /** For this room (or the whole property), in order, only those still valid. */
  proposals: PendingProposal[]
  accept(ids: string[]): Promise<{ added: number; skipped: number }>
  dismiss(ids: string[]): Promise<void>
} {
  const app = useServices()
  const key = stable({ kind: 'talk', roomId })
  const loadSaved = useMemo(
    () => app && (() => app.talk.state(surveyId, roomId)),
    [app, surveyId, roomId]
  )
  const { data } = useLive(
    loadSaved,
    app ? [app.repo.subscribe, app.connectivity.subscribe, app.session.subscribe] : []
  )
  // Apart, so the level meter does not re-read the saved data four times a second.
  const loadActive = useMemo(() => app && (async () => app.voice.active()), [app])
  const { data: active } = useLive(loadActive, app ? [app.voice.subscribe] : [])
  const mine = !!active && active.surveyId === surveyId && stable(active.target) === key

  // Leaving the screen saves what was said.
  useEffect(
    () => () => {
      const now = app?.voice.active()
      if (app && now && now.surveyId === surveyId && stable(now.target) === key) void app.voice.stop().catch(() => {})
    },
    [app, surveyId, key]
  )

  return {
    phase: mine ? 'recording' : (data?.phase ?? 'idle'),
    seconds: mine ? active.seconds : 0,
    level: mine ? active.level : 0,
    proposals: data?.proposals ?? [],
    start: useCallback(
      async () => (app ? app.voice.start(surveyId, JSON.parse(key) as VoiceTarget) : 'failed'),
      [app, surveyId, key]
    ),
    stop: useCallback(async () => app?.voice.stop(), [app]),
    cancel: useCallback(async () => app?.voice.cancel(), [app]),
    retry: useCallback(async () => app?.talk.retry(surveyId, roomId), [app, surveyId, roomId]),
    discard: useCallback(async () => app?.talk.discard(surveyId, roomId), [app, surveyId, roomId]),
    accept: useCallback(
      async (ids: string[]) => {
        if (!app) throw new Error('The app is still starting')
        return app.talk.accept(surveyId, ids)
      },
      [app, surveyId]
    ),
    dismiss: useCallback(async (ids: string[]) => app?.talk.dismiss(surveyId, ids), [app, surveyId]),
  }
}

/** Runs once at the app root: tells the surveyor, without blocking, that words were kept but suggestions were not available. */
export function useTalkFallback(show: (message: string) => void): void {
  const app = useServices()
  useEffect(() => app?.sync.onFallback(() => show(FALLBACK_MESSAGE)), [app, show])
}

export function usePendingProposals(surveyId: string): { roomId?: string; count: number }[] {
  const app = useServices()
  const load = useMemo(() => app && (() => app.talk.counts(surveyId)), [app, surveyId])
  const { data } = useLive(load, app ? [app.repo.subscribe] : [])
  return data ?? []
}

export function useAssistant(surveyId: string): {
  readMeter(imageUri: string): Promise<ReadMeterResult>
  review(): Promise<ReviewResult>
} {
  const app = useServices()
  return {
    readMeter: useCallback(
      async (imageUri: string): Promise<ReadMeterResult> =>
        app ? app.talk.readMeter(surveyId, imageUri) : { ok: false, reason: 'unavailable' },
      [app, surveyId]
    ),
    review: useCallback(
      async (): Promise<ReviewResult> => (app ? app.talk.review(surveyId) : { ok: false, reason: 'unavailable' }),
      [app, surveyId]
    ),
  }
}
