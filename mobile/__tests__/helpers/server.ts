import { fromLegacy, type CaptureV2, type CheckItem } from '@core'
import type { FetchLike, Job, Profile } from '../../lib/types'

export const config = { apiBaseUrl: 'https://api.test', supabaseUrl: 'https://auth.test', supabaseAnonKey: 'anon' }

export const profile = (id = 'user-1'): Profile => ({
  id,
  display_name: 'Test Surveyor',
  email: `${id}@example.test`,
  role: 'surveyor',
  is_surveyor: true,
  must_change_password: false,
})

export const blank = (): CaptureV2 => fromLegacy({}, [])

export const job = (id: string, date = '2000-01-01'): Job =>
  ({
    id,
    client_name: 'Test Client',
    survey_completed: false,
    updated_at: 'u0',
    customer: null,
    booking: { id: `b-${id}`, booking_date: date, start_time: '09:00:00', end_time: null, status: 'scheduled', notes: null },
  }) as Job

interface Stored {
  job: Job
  capture: CaptureV2
  version: number
  keys: string[]
}

export interface ServerPhoto {
  meta: Record<string, any>
  file: string
  original?: string
}

/** RN's FormData keeps `_parts`; the standard one has `entries`. */
function fields(form: any): Record<string, string> {
  return Object.fromEntries(form._parts ?? [...form.entries()])
}

const reply = (status: number, data: unknown) => ({ status, json: async () => JSON.parse(JSON.stringify(data)) })

/** Implements the mobile API's replay and If-Match rules, and counts applied writes. */
export function fakeServer() {
  const surveys = new Map<string, Stored>()
  let access = 1
  let refresh = 1
  const server = {
    surveys,
    user: profile(),
    applied: 0,
    photos: new Map<string, ServerPhoto>(),
    /** Every photo request that reached the server, e.g. 'original p1'. */
    log: [] as string[],
    /** Every signed-in API request, in order, e.g. 'PUT surveys/s1'. */
    requests: [] as string[],
    /** Force a status for submit. */
    failSubmit: 0,
    /** While set, a submit is refused with these. */
    submitChecks: null as CheckItem[] | null,
    submitted: 0,
    transcribed: 0,
    transcript: 'damp by the window',
    /** What `extract` suggests; `extractBody` replaces the whole reply. */
    proposals: [] as unknown[],
    extractBody: undefined as unknown,
    failExtract: 0,
    extracts: [] as any[],
    meter: { value: 28 as number | null, unit: '%', confidence: 'high' },
    failMeter: 0,
    meterForms: [] as Record<string, string>[],
    notes: [{ text: 'No photo of the front wall.' }] as { text: string; roomId?: string }[],
    failReview: 0,
    reviews: [] as any[],
    /** Force a status for photo requests or transcription. */
    failPhotos: 0,
    failVoice: 0,
    refreshes: 0,
    puts: [] as { id: string; key?: string; ifMatch?: string }[],
    offline: false,
    /** The next PUT is applied but its response never arrives. */
    loseResponse: false,
    rejectAccess: false,
    refreshMode: 'ok' as 'ok' | 'network' | 'revoked',
    /** Force a status for one survey's PUT. */
    failPut: {} as Record<string, number>,
    hold: null as null | ((url: string, method: string) => Promise<void> | void),

    add(id: string, date?: string) {
      surveys.set(id, { job: job(id, date), capture: blank(), version: 1, keys: [] })
    },
    /** A change made by someone else. */
    edit(id: string, change: (c: CaptureV2) => void) {
      const s = surveys.get(id)!
      change(s.capture)
      s.version++
    },
    expireAccess() {
      access++
    },

    fetch: (async (url, init = {}) => {
      const method = init.method ?? 'GET'
      if (server.offline) throw new TypeError('Network request failed')
      await server.hold?.(url, method)
      const headers = init.headers ?? {}
      const tokens = () => ({ access_token: `access-${access}`, refresh_token: `refresh-${refresh}`, expires_in: 3600 })

      if (url.startsWith(config.supabaseUrl)) {
        if (url.includes('grant_type=password')) {
          return JSON.parse(init.body as string).password === 'right' ? reply(200, tokens()) : reply(400, { error: 'invalid_grant' })
        }
        if (url.includes('grant_type=refresh_token')) {
          server.refreshes++
          if (server.refreshMode === 'network') throw new TypeError('Network request failed')
          const stale = JSON.parse(init.body as string).refresh_token !== `refresh-${refresh}`
          if (server.refreshMode === 'revoked' || stale) return reply(400, { error: 'invalid_grant' })
          access++
          refresh++
          return reply(200, tokens())
        }
        return reply(204, {})
      }

      if (server.rejectAccess || headers.Authorization !== `Bearer access-${access}`) {
        return reply(401, { error: 'Sign in again' })
      }
      const path = url.slice(`${config.apiBaseUrl}/api/mobile/`.length)
      server.requests.push(`${method} ${path}`)
      if (path === 'me') return reply(200, { profile: server.user })
      if (path === 'jobs') return reply(200, { jobs: [...surveys.values()].map((s) => s.job) })

      if (path === 'transcribe') {
        if (server.failVoice) return reply(server.failVoice, { error: 'Refused' })
        server.transcribed++
        return reply(200, { text: server.transcript })
      }
      const unavailable = (status: number) => reply(status, { error: 'Unavailable', code: 'assistant_unavailable' })
      if (path === 'extract') {
        server.extracts.push(JSON.parse(init.body as string))
        if (server.failExtract) return unavailable(server.failExtract)
        return reply(200, server.extractBody ?? { proposals: server.proposals, rejected: 0 })
      }
      if (path === 'read-meter') {
        server.meterForms.push(fields(init.body))
        return server.failMeter ? unavailable(server.failMeter) : reply(200, server.meter)
      }
      if (path === 'review') {
        server.reviews.push(JSON.parse(init.body as string))
        return server.failReview ? unavailable(server.failReview) : reply(200, { notes: server.notes })
      }
      const [, id, sub, photoId] = path.split('/')
      const s = surveys.get(id)
      if (!s) return reply(404, { error: 'Survey not found' })
      if (sub === 'submit') {
        if (server.failSubmit) return reply(server.failSubmit, { error: 'Refused' })
        const already = !!s.job.survey_completed
        if (!already) {
          if (s.job.capture_source !== 'native') {
            return reply(409, { error: 'Save the survey from the app before submitting' })
          }
          if (server.submitChecks) return reply(422, { error: 'Not ready', checks: server.submitChecks })
          s.job = { ...s.job, survey_completed: true }
          server.submitted++
        }
        return reply(200, { completed: true, already_completed: already, warnings: [] })
      }
      if (sub === 'photos') {
        if (server.failPhotos) return reply(server.failPhotos, { error: 'Refused' })
        if (method === 'POST') {
          const form = fields(init.body)
          const { file, variant, ...meta } = form
          const data = JSON.parse(file).data as string
          const old = server.photos.get(meta.id)
          server.log.push(`${variant ?? 'main'} ${meta.id}`)
          if (variant === 'original') {
            server.photos.set(meta.id, { file: '', ...old, meta: old?.meta ?? {}, original: data })
            return reply(200, { original_path: `${id}/${meta.step}/${meta.id}.orig.jpg` })
          }
          const kept = old?.meta.id
            ? old.meta
            : { ...meta, survey_id: id, storage_path: `${id}/${meta.step}/${meta.id}.jpg` }
          server.photos.set(meta.id, { ...old, meta: kept, file: data })
          return reply(200, { photo: kept, duplicate: !!old?.meta.id })
        }
        server.log.push(`${method} ${photoId}`)
        const photo = server.photos.get(photoId)
        if (method === 'DELETE') {
          server.photos.delete(photoId)
          return reply(200, { deleted: !!photo })
        }
        if (!photo?.meta.id) return reply(404, { error: 'Photo not found' })
        Object.assign(photo.meta, JSON.parse(init.body as string))
        return reply(200, { photo: photo.meta })
      }
      if (method === 'GET') {
        const photos = [...server.photos.values()].map((p) => p.meta).filter((m) => m.survey_id === id)
        return reply(200, { survey: s.job, capture: s.capture, updated_at: `v${s.version}`, photos })
      }
      const key = headers['Idempotency-Key']
      const ifMatch = headers['If-Match']
      server.puts.push({ id, key, ifMatch })
      if (server.failPut[id]) return reply(server.failPut[id], { error: 'Refused' })
      if (!(key && s.keys.includes(key))) {
        if (ifMatch && ifMatch !== `v${s.version}`) {
          return reply(409, { error: 'Changed', updated_at: `v${s.version}` })
        }
        s.capture = JSON.parse(init.body as string).capture
        s.version++
        s.job = { ...s.job, capture_source: 'native' }
        if (key) s.keys = [...s.keys, key].slice(-20)
        server.applied++
      }
      if (server.loseResponse) {
        server.loseResponse = false
        throw new TypeError('Network request failed')
      }
      return reply(200, { capture: s.capture, updated_at: `v${s.version}`, replayed: false })
    }) as FetchLike,
  }
  return server
}
