// Bearer-token auth and the shared response envelope for /api/mobile/*.
// The service client bypasses RLS: every route must check assignment itself.

import { NextRequest, NextResponse } from 'next/server'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { UserProfile } from '@/types/database.types'

export class MobileError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly extra: Record<string, unknown> = {}
  ) {
    super(message)
  }
}

function getServiceClient(): SupabaseClient {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: { fetch: (i, init) => fetch(i, { ...init, cache: 'no-store' }) },
  })
}

export type MobileUser = { profile: UserProfile; service: SupabaseClient }
export type MobileAuthResult = MobileUser | { failure: { status: number; error: string } }

export async function getMobileUser(request: NextRequest): Promise<MobileAuthResult> {
  const token = /^Bearer\s+(\S+)$/i.exec(request.headers.get('authorization') ?? '')?.[1]
  if (!token) return { failure: { status: 401, error: 'Authentication required' } }

  const service = getServiceClient()
  const { data, error } = await service.auth.getUser(token)
  if (error || !data.user) {
    // A 401 signs the app out, so an unreachable auth server must not produce one.
    const status = error?.status
    if (error && (!status || status < 400 || status >= 500 || status === 429)) {
      console.error('[mobile] auth server unavailable:', error.message)
      return { failure: { status: 503, error: 'Authentication service unavailable' } }
    }
    return { failure: { status: 401, error: 'Invalid or expired session' } }
  }

  const { data: profile, error: profileError } = await service
    .from('user_profiles')
    .select('*')
    .eq('user_id', data.user.id)
    .maybeSingle()
  if (profileError) throw new Error(`Profile read failed: ${profileError.message}`)
  if (!profile || !profile.is_active) return { failure: { status: 403, error: 'Account not active' } }

  return { profile: profile as UserProfile, service }
}

export function canAccessSurvey(profile: UserProfile, survey: { surveyor_id?: string | null }): boolean {
  return profile.role === 'admin' || survey.surveyor_id === profile.id
}

/** Auth, error mapping and no-store for a mobile route. */
export function mobileRoute<P = Record<string, never>>(
  handler: (request: NextRequest, user: MobileUser, params: P) => Promise<unknown>
) {
  return async (request: NextRequest, context: { params: P }): Promise<NextResponse> => {
    let response: NextResponse
    try {
      const auth = await getMobileUser(request)
      if ('failure' in auth) {
        response = NextResponse.json({ error: auth.failure.error }, { status: auth.failure.status })
      } else {
        const result = await handler(request, auth, context.params)
        response = result instanceof NextResponse ? result : NextResponse.json(result)
      }
    } catch (err) {
      if (err instanceof MobileError) {
        response = NextResponse.json({ error: err.message, ...err.extra }, { status: err.status })
      } else {
        console.error(`[mobile] ${request.method} ${request.nextUrl.pathname} failed:`, err)
        response = NextResponse.json({ error: 'Internal server error' }, { status: 500 })
      }
    }
    response.headers.set('Cache-Control', 'no-store')
    return response
  }
}
