// Server side: price the reference jobs with draft prices laid over the live rows.
// The client built here refuses anything but reads, so a preview cannot write.

import { createClient } from '@supabase/supabase-js'
import type { Draft, PreviewJob, Price } from './price-book'
import { runPricingSmoke, type SmokeCheckResult } from './pricing-smoke'

const NAMES: Record<string, string> = {
  'full-coverage-damp': 'Damp proofing job',
  'full-coverage-condensation': 'Condensation job',
  'full-coverage-timber': 'Timber job',
  'full-coverage-woodworm': 'Woodworm job',
  'dpc-resin-travel-20mi-2men': 'Damp course and floor resin, 20 miles away',
}

const PATCHED: Record<string, { match: string; set: string; drafts: keyof Draft }> = {
  pricing_config: { match: 'config_key', set: 'config_value', drafts: 'config' },
  materials_catalog: { match: 'id', set: 'unit_cost', drafts: 'materials' },
}

/** Reads only. Every failed read is recorded, because the pricing loaders swallow errors. */
export function overlayFetch(draft: Draft, send: typeof fetch, failures: string[]): typeof fetch {
  return async (input, init) => {
    const method = init?.method ?? (input instanceof Request ? input.method : 'GET')
    if (method !== 'GET' && method !== 'HEAD') throw new Error(`Price preview refused a ${method} request`)

    const url = new URL(input instanceof Request ? input.url : String(input))
    const table = url.pathname.split('/').pop() ?? ''
    const patch = PATCHED[table]
    const select = url.searchParams.get('select')
    // Rows are matched on a column the loader may not have asked for.
    if (patch && select && select !== '*' && !select.split(',').includes(patch.match)) {
      url.searchParams.set('select', `${select},${patch.match}`)
    }

    try {
      const res = await send(url.toString(), { ...init, cache: 'no-store' })
      if (!res.ok) failures.push(`${table} ${res.status}`)
      if (!res.ok || !patch || method === 'HEAD') return res
      const values = draft[patch.drafts]
      const rows = (await res.json()) as Record<string, unknown>[]
      const patched = rows.map((row) => {
        const value = values[String(row[patch.match])]
        return value !== undefined && patch.set in row ? { ...row, [patch.set]: value } : row
      })
      return new Response(JSON.stringify(patched), { status: res.status, headers: { 'content-type': 'application/json' } })
    } catch (err) {
      failures.push(`${table} unreadable`)
      throw err
    }
  }
}

/** Both runs see the same snapshot, and each row is fetched once. */
function onceEach(send: typeof fetch): typeof fetch {
  const seen = new Map<string, Promise<{ status: number; body: string; type: string }>>()
  return async (input, init) => {
    const key = `${init?.method ?? 'GET'} ${String(input)}`
    let hit = seen.get(key)
    if (!hit) {
      hit = send(input, init).then(async (res) => ({
        status: res.status,
        body: await res.text(),
        type: res.headers.get('content-type') ?? 'application/json',
      }))
      seen.set(key, hit)
    }
    const { status, body, type } = await hit
    return new Response(body || null, { status, headers: { 'content-type': type } })
  }
}

interface PreviewOptions {
  url: string
  key: string
  fetch?: typeof fetch
}

async function run(draft: Draft, send: typeof fetch, { url, key }: PreviewOptions): Promise<SmokeCheckResult[]> {
  const failures: string[] = []
  const client = createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: { fetch: overlayFetch(draft, send, failures) },
  })
  const { results } = await runPricingSmoke(client)
  if (failures.length) throw new Error(`Price preview reads failed: ${failures.join(', ')}`)
  const missing = results.flatMap((r) => r.missingTemplates)
  if (missing.length) throw new Error(`Price preview is missing templates: ${missing.join(', ')}`)
  return results
}

const price = (r: SmokeCheckResult): Price => ({ ex: r.current.subtotal_ex_vat, inc: r.current.total_inc_vat })
const minus = (a: number, b: number) => Math.round((a - b) * 100) / 100

export async function previewPrices(draft: Draft, options: PreviewOptions): Promise<PreviewJob[]> {
  const send = onceEach(options.fetch ?? fetch)
  const today = await run({ config: {}, materials: {} }, send, options)
  const changed = Object.keys(draft.config).length + Object.keys(draft.materials).length > 0
  const next = changed ? await run(draft, send, options) : today

  return next.map((job, i) => {
    const before = price(today[i])
    const after = price(job)
    return {
      id: job.scenarioId,
      name: NAMES[job.scenarioId] ?? job.label,
      today: before,
      next: after,
      diff: { ex: minus(after.ex, before.ex), inc: minus(after.inc, before.inc) },
      baselineDiff: job.baseline ? job.delta : null,
    }
  })
}
