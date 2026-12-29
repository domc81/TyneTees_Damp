import { fromLegacy, type CaptureV2 } from '@core'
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
          return JSON.parse(init.body!).password === 'right' ? reply(200, tokens()) : reply(400, { error: 'invalid_grant' })
        }
        if (url.includes('grant_type=refresh_token')) {
          server.refreshes++
          if (server.refreshMode === 'network') throw new TypeError('Network request failed')
          const stale = JSON.parse(init.body!).refresh_token !== `refresh-${refresh}`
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
      if (path === 'me') return reply(200, { profile: server.user })
      if (path === 'jobs') return reply(200, { jobs: [...surveys.values()].map((s) => s.job) })

      const id = path.split('/')[1]
      const s = surveys.get(id)
      if (!s) return reply(404, { error: 'Survey not found' })
      if (method === 'GET') {
        return reply(200, { survey: s.job, capture: s.capture, updated_at: `v${s.version}`, photos: [] })
      }
      const key = headers['Idempotency-Key']
      const ifMatch = headers['If-Match']
      server.puts.push({ id, key, ifMatch })
      if (server.failPut[id]) return reply(server.failPut[id], { error: 'Refused' })
      if (!(key && s.keys.includes(key))) {
        if (ifMatch && ifMatch !== `v${s.version}`) {
          return reply(409, { error: 'Changed', updated_at: `v${s.version}` })
        }
        s.capture = JSON.parse(init.body!).capture
        s.version++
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
