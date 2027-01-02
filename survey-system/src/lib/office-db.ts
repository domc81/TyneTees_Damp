// Server-side only: service client, caller check and batched reads for the office routes.

import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { createClient as createSessionClient } from '@/lib/supabase-server'

export function officeDb(): SupabaseClient {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: { fetch: (i, init) => fetch(i, { ...init, cache: 'no-store' }) },
  })
}

export interface Caller {
  id: string
  role: string
}

export async function getCaller(
  db: SupabaseClient,
  roles: string[]
): Promise<{ profile: Caller } | { status: 401 | 403; error: string }> {
  const { data: { user }, error } = await createSessionClient().auth.getUser()
  if (error || !user) return { status: 401, error: 'Not signed in' }

  const { data: profile, error: profileError } = await db
    .from('user_profiles')
    .select('id, role, is_active')
    .eq('user_id', user.id)
    .maybeSingle()
  if (profileError) throw new Error(`user_profiles: ${profileError.message}`)
  if (!profile?.is_active || !roles.includes(profile.role)) return { status: 403, error: 'Forbidden' }
  return { profile: { id: profile.id, role: profile.role } }
}

/** True only for an account with an active staff profile. A valid sign-in alone is not enough. */
export async function isActiveStaff(userId: string): Promise<boolean> {
  const { data, error } = await officeDb()
    .from('user_profiles')
    .select('id')
    .eq('user_id', userId)
    .eq('is_active', true)
    .maybeSingle()
  if (error) throw new Error(`user_profiles: ${error.message}`)
  return !!data
}

const PAGE = 1000
const CHUNK = 150

type Page = PromiseLike<{ data: unknown; error: { message: string } | null }>

/** Every row of a query. Throws on error: a failed read must never look like an empty one. */
export async function readAll<T>(label: string, page: (from: number, to: number) => Page): Promise<T[]> {
  const rows: T[] = []
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await page(from, from + PAGE - 1)
    if (error) throw new Error(`${label}: ${error.message}`)
    const batch = (data ?? []) as T[]
    rows.push(...batch)
    if (batch.length < PAGE) return rows
  }
}

/** readAll over an id list, chunked to keep request URLs short. */
export async function readIn<T>(
  label: string,
  ids: string[],
  page: (chunk: string[], from: number, to: number) => Page
): Promise<T[]> {
  const unique = Array.from(new Set(ids))
  const chunks: string[][] = []
  for (let i = 0; i < unique.length; i += CHUNK) chunks.push(unique.slice(i, i + CHUNK))
  const results = await Promise.all(
    chunks.map((chunk) => readAll<T>(label, (from, to) => page(chunk, from, to)))
  )
  return results.flat()
}

export function groupBy<T>(rows: T[], key: (row: T) => string): Map<string, T[]> {
  const map = new Map<string, T[]>()
  for (const row of rows) {
    const k = key(row)
    const list = map.get(k)
    if (list) list.push(row)
    else map.set(k, [row])
  }
  return map
}
