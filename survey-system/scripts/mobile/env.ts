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

export const must = <T>(r: { data: T; error: any }): T => {
  if (r.error) throw new Error(r.error.message)
  return r.data
}

export async function request(method: string, url: string, body: unknown, headers: Record<string, string>, auth: string | null) {
  const form = body instanceof FormData
  const res = await fetch(`${API}/api/mobile/${url}`, {
    method,
    headers: {
      ...(auth ? { Authorization: `Bearer ${auth}` } : {}),
      ...(body && !form ? { 'Content-Type': 'application/json' } : {}),
      ...headers,
    },
    body: body === undefined ? undefined : form ? (body as FormData) : typeof body === 'string' ? body : JSON.stringify(body),
  })
  const text = await res.text()
  let parsed: any = null
  try {
    parsed = JSON.parse(text)
  } catch {}
  return { status: res.status, body: parsed }
}

export const JPEG = Buffer.from('/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDABsSFBcUERsXFhceHBsgKEIrKCUlKFE6PTBCYFVlZF9VXVtqeJmBanGQc1tdhbWGkJ6jq62rZ4C8ybqmx5moq6T/2wBDARweHigjKE4rK06kbl1upKSkpKSkpKSkpKSkpKSkpKSkpKSkpKSkpKSkpKSkpKSkpKSkpKSkpKSkpKSkpKSkpKT/wAARCAAwAEADASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwCtRRRWJqFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQB//Z', 'base64')
export function photo(id: string, step: string, category: string, extra: Record<string, string> = {}, file: Buffer = JPEG) {
  const f = new FormData()
  f.set('file', new Blob([new Uint8Array(file)], { type: 'image/jpeg' }), 'p.jpg')
  for (const [k, v] of Object.entries({ id, step, category, description: 'ZZTEST photo', ...extra })) f.set(k, v)
  return f
}
export async function listStored(db: SupabaseClient<any>, bucket: string, folder: string): Promise<string[]> {
  return (must(await db.storage.from(bucket).list(folder, { limit: 100 })) ?? []).map((f) => `${folder}/${f.name}`)
}

/** Back to "booked, nothing captured". ZZTEST jobs only. */
export async function resetSurvey(db: SupabaseClient<any>, surveyId: string, enquiryId: string) {
  const photos: string[] = []
  for (const s of ['site_details', 'external_inspection', 'room_inspection']) {
    photos.push(...(await listStored(db, 'survey-photos', `${surveyId}/${s}`)))
  }
  if (photos.length) must(await db.storage.from('survey-photos').remove(photos))
  const plans = await listStored(db, 'company-assets', `survey-plans/${surveyId}`)
  if (plans.length) must(await db.storage.from('company-assets').remove(plans))
  for (const t of ['survey_documents', 'quotations', 'survey_reports', 'survey_rooms', 'notifications']) must(await db.from(t).delete().eq('survey_id', surveyId))
  must(
    await db
      .from('surveys')
      .update({ survey_data: {}, capture_data: null, capture_source: null, plan_svg_path: null, survey_completed: false, status: 'draft', survey_tags: [] })
      .eq('id', surveyId)
  )
  must(await db.from('enquiries').update({ status: 'booked' }).eq('id', enquiryId))
}
