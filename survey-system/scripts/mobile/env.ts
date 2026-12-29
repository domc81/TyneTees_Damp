// Shared by the live mobile-API harness. Reads credentials at run time; never logs them.
import * as fs from 'fs'
import * as path from 'path'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'

export const API = process.env.MOBILE_API_BASE || 'https://ttdp.dc81.io'
export const UX_SURVEYOR = '1b2fc04f-8401-438f-9090-bfdddb226ded'
export const OTHER_SURVEYOR = '6f64abdb-c9f1-4229-a175-53f36c5286de' // DC81 (developer) profile
export const MANIFEST = path.resolve(__dirname, 'zztest-manifest.json')

function creds(file: string): (key: string) => string {
  const raw = fs.readFileSync(path.join('/home/dominic/.credentials', file), 'utf8')
  return (key) => {
    const m = raw.match(new RegExp(`^(?:export\\s+)?${key}=["']?([^"'\\n]+)["']?\\s*$`, 'm'))
    if (!m) throw new Error(`${key} missing from ${file}`)
    return m[1].trim()
  }
}
const ttdp = creds('.ttdp-supabase-credentials')

export function serviceClient(): SupabaseClient<any> {
  process.env.NEXT_PUBLIC_SUPABASE_URL ||= ttdp('TTDP_SUPABASE_URL')
  return createClient(ttdp('TTDP_SUPABASE_URL'), ttdp('TTDP_SUPABASE_SERVICE_ROLE_KEY'), {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}

export async function signIn(who: 'SURVEYOR' | 'OFFICE'): Promise<string> {
  const ux = creds('.ux-audit-credentials')
  const client = createClient(ttdp('TTDP_SUPABASE_URL'), ttdp('TTDP_SUPABASE_ANON_KEY'), {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { data, error } = await client.auth.signInWithPassword({
    email: ux(`UX_TTDP_${who}_EMAIL`),
    password: ux(`UX_TTDP_${who}_PASSWORD`),
  })
  if (error || !data.session) throw new Error(`UX ${who} sign-in failed: ${error?.message}`)
  return data.session.access_token
}
