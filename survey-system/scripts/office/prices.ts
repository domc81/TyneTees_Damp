/**
 * Price book and live preview. Reads the live database, never writes.   npx tsx scripts/office/prices.ts
 */
import { data, draft, props } from './prices-fixtures'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import * as fs from 'node:fs'
import { createClient } from '@supabase/supabase-js'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { PriceBookView } from '../../src/components/prices/PriceBookView'
import { buildChecklist, type SetupFacts } from '../../src/components/setup/checklist'
import {
  buildDiffRows, CONFIG_FIELDS, EMPTY_DRAFT, isUsed, notSaved, setDraft, toDisplay, toStored, usedProductKeys,
  type Draft, type Material, type PreviewJob,
} from '../../src/lib/price-book'
import { overlayFetch, previewPrices } from '../../src/lib/price-preview'
import { runPricingSmoke } from '../../src/lib/pricing-smoke'
import { serviceClient } from '../mobile/env'

const pass = (what: string) => console.log(`PASS ${what}`)
const get = (name: string) => {
  const raw = fs.readFileSync('/home/dominic/.credentials/.ttdp-supabase-credentials', 'utf8')
  const m = raw.match(new RegExp(`^(?:export\\s+)?${name}=["']?([^"'\\n]+)["']?\\s*$`, 'm'))
  if (!m) throw new Error(`${name} missing`)
  return m[1].trim()
}

async function main() {
  const db = serviceClient()
  const options = { url: get('TTDP_SUPABASE_URL'), key: get('TTDP_SUPABASE_SERVICE_ROLE_KEY') }
  const rows = async <T>(table: string) => {
    const { data: found, error } = await db.from(table).select('*')
    if (error) throw new Error(error.message)
    return found as T[]
  }
  const config = await rows<{ config_key: string; config_value: number }>('pricing_config')
  const materials = await rows<Material>('materials_catalog')
  const used = usedProductKeys(await rows('costing_line_templates'))

  // Conversions
  for (const f of CONFIG_FIELDS) {
    const row = config.find((r) => r.config_key === f.key)
    assert.ok(row, `${f.key} is not in pricing_config`)
    assert.equal(toStored(f.kind, toDisplay(f.kind, Number(row.config_value))), Number(row.config_value), f.key)
  }
  for (let i = 0; i <= 50000; i++) {
    const v = i / 10000
    assert.equal(toStored('percent', toDisplay('percent', v)), v)
    assert.equal(toStored('wastage', toDisplay('wastage', 1 + v)), Math.round((1 + v) * 10000) / 10000)
  }
  pass('every live config value round-trips through the screen')

  // Empty draft = live run = seed-baselines --check
  const live = (await runPricingSmoke(db)).results
  const empty = await previewPrices(EMPTY_DRAFT, options)
  assert.equal(empty.length, 5)
  empty.forEach((job, i) => {
    assert.deepEqual(job.next, { ex: live[i].current.subtotal_ex_vat, inc: live[i].current.total_inc_vat })
    assert.deepEqual(job.diff, { ex: 0, inc: 0 })
  })
  let check: string
  try {
    check = execFileSync('npx', ['tsx', 'scripts/smoke/seed-baselines.ts', '--check'], { encoding: 'utf8' })
  } catch (err) {
    check = (err as { stdout: string }).stdout
  }
  empty.forEach((job, i) => {
    const line = check.split('\n').find((l) => l.startsWith(live[i].scenarioId + ' '))
    assert.ok(line, `no --check line for ${live[i].scenarioId}`)
    const moved = line.match(/Δ £(-?[\d.]+)/)
    assert.equal(job.baselineDiff?.toFixed(2), (moved ? Number(moved[1]) : 0).toFixed(2))
    assert.equal(job.next.ex.toFixed(2), line.match(/ex-VAT £\s*([\d.]+)/)![1])
  })
  pass(`empty draft equals the live run to the penny; baseline differences equal --check (${empty.map((j) => j.baselineDiff).join(', ')})`)

  // Independent calculation: edit the tables as JSON and serve them from a stub
  const independent = async (editConfig: (k: string, v: number) => number, editCost: (m: Material) => number) => {
    const tables: Record<string, unknown[]> = {
      pricing_config: config.map((r) => ({ ...r, config_value: editConfig(r.config_key, Number(r.config_value)) })),
      materials_catalog: materials.map((m) => ({ ...m, unit_cost: editCost(m) })),
    }
    let served = 0
    const stub: typeof fetch = async (input, init) => {
      const url = new URL(String(input))
      const table = tables[url.pathname.split('/').pop()!]
      if (!table) return fetch(input, init)
      served++
      const active = url.searchParams.get('is_active') === 'eq.true'
      const body = active ? (table as Material[]).filter((m) => m.is_active) : table
      return new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' } })
    }
    const client = createClient(options.url, options.key, { auth: { persistSession: false }, global: { fetch: stub } })
    const { results } = await runPricingSmoke(client)
    assert.ok(served > 0)
    return results.map((r) => ({ ex: r.current.subtotal_ex_vat, inc: r.current.total_inc_vat }))
  }
  const next = (jobs: PreviewJob[]) => jobs.map((j) => j.next)
  const moved = (jobs: PreviewJob[]) => jobs.filter((j) => j.diff.ex !== 0).length

  const rate = Number(config.find((r) => r.config_key === 'hourly_labour_rate')!.config_value)
  const raised = toStored('money', rate * 1.1)
  const rateJobs = await previewPrices({ config: { hourly_labour_rate: raised }, materials: {} }, options)
  assert.deepEqual(next(rateJobs), await independent((k, v) => (k === 'hourly_labour_rate' ? raised : v), (m) => Number(m.unit_cost)))
  assert.equal(moved(rateJobs), 5)
  pass(`labour rate +10% matches the independent calculation (differences ${rateJobs.map((j) => j.diff.ex).join(', ')})`)

  const inQuotes = materials.filter((m) => isUsed(m, used))
  const cream = inQuotes.find((m) => m.product_key === 'wykamol_ultracure_dpc_cream')!
  const creamCost = Number(cream.unit_cost) + 1
  const creamJobs = await previewPrices({ config: {}, materials: { [cream.id]: creamCost } }, options)
  assert.deepEqual(next(creamJobs), await independent((_, v) => v, (m) => (m.id === cream.id ? creamCost : Number(m.unit_cost))))
  assert.ok(moved(creamJobs) >= 1)
  pass(`DPC cream +£1 matches the independent calculation and moves ${moved(creamJobs)} job(s)`)

  const unused = materials.filter((m) => !isUsed(m, used))
  const unusedDraft: Draft = { config: {}, materials: Object.fromEntries(unused.map((m) => [m.id, Number(m.unit_cost) + 100])) }
  assert.ok(unused.length > 0)
  assert.equal(moved(await previewPrices(unusedDraft, options)), 0)
  pass(`${unused.length} "not used" materials +£100 each move nothing; ${inQuotes.length} are used`)

  const silent: string[] = []
  for (const m of inQuotes) {
    const jobs = await previewPrices({ config: {}, materials: { [m.id]: Number(m.unit_cost) + 100 } }, options)
    if (!moved(jobs)) silent.push(m.product_key!)
  }
  console.log(`INFO used materials the five example jobs do not exercise: ${silent.join(', ') || 'none'}`)

  // The overlay cannot write, and a failed read is never a number
  let sent = 0
  const guard = overlayFetch(EMPTY_DRAFT, async () => { sent++; return new Response('[]') }, [])
  for (const method of ['POST', 'PATCH', 'PUT', 'DELETE']) {
    await assert.rejects(guard(`${options.url}/rest/v1/pricing_config`, { method }), /refused/)
  }
  assert.equal(sent, 0)
  pass('the overlay client throws on every write and sends nothing')

  for (const table of ['pricing_config', 'materials_catalog', 'costing_sections', 'costing_line_templates', 'pricing_smoke_baselines']) {
    const broken: typeof fetch = async (input, init) =>
      new URL(String(input)).pathname.endsWith(table) ? new Response('{"message":"no"}', { status: 500 }) : fetch(input, init)
    await assert.rejects(previewPrices(EMPTY_DRAFT, { ...options, fetch: broken }), /reads failed/, table)
  }
  pass('a failed read of any pricing table rejects the preview')

  // Draft, diff rows, unsaved detection
  assert.deepEqual(setDraft(draft, 'config', 'hourly_labour_rate', 30.63, 30.63).config, {})
  const diff = buildDiffRows(data, draft)
  assert.deepEqual(diff.map((r) => [r.label, r.oldValue, r.newValue]), [
    ['Hourly labour rate', '£30.63', '£33.69'],
    ['Wykamol Ultracure Damp Proofing Cream', '£13.93', '£14.93'],
  ])
  assert.equal(buildDiffRows(data, { config: { vat_rate: 0 }, materials: {} })[0].danger, true)
  assert.equal(buildDiffRows(data, { config: {}, materials: { m1: 429 } })[0].warn, true)
  assert.deepEqual(notSaved(draft, data), draft)
  assert.deepEqual(notSaved(draft, { ...data, config: { ...data.config, hourly_labour_rate: 33.69 } }).config, {})
  pass('diff rows, large-move and zero flags, and refused saves are detected on re-read')

  // Screen states
  const html = (patch = {}) => renderToStaticMarkup(createElement(PriceBookView, props(patch)))
  const count = (s: string, part: string) => s.split(part).length - 1
  const admin = html()
  for (const text of ['2 changes', 'Review changes', 'What this does to five example jobs', 'Not used in quote prices']) {
    assert.ok(admin.includes(text), text)
  }
  assert.equal(count(admin, 'btn-primary'), 1)
  const office = html({ isAdmin: false, draft: EMPTY_DRAFT })
  assert.equal(count(office, 'type="number"'), 0)
  assert.ok(office.includes('Only an admin can change prices.'))
  assert.ok(!office.includes('Review changes') && !office.includes('btn-primary'))
  const open = html({ confirmOpen: true })
  const dialog = open.slice(open.indexOf('role="dialog"'))
  for (const text of ['Check your price changes', '£30.63', '£33.69', '£13.93', '£14.93', 'Price per 1ltr Cartridge']) {
    assert.ok(dialog.includes(text), text)
  }
  assert.ok(html({ preview: { status: 'failed', jobs: null } }).includes('Try again'))
  pass('admin shows save bar, preview and one primary; office is read only; dialog gets the diff rows')

  // Setup checklist
  const facts: SetupFacts = {
    company: { name: 'A', trading_name: null, phone_primary: '1', email_primary: 'a@b', registered_address_line1: '1 St', logo_url: null, terms_and_conditions: 't' },
    locations: 1, surveyorIds: ['a', 'b'], surveyorIdsWithHours: ['a'],
    emailSettings: { email_mode: 'custom', custom_from_email: '', platform_from_email: 'x@y' },
    labourRate: 30, zeroPricedMaterials: 0,
  }
  assert.deepEqual(buildChecklist(facts).filter((i) => !i.done).map((i) => i.id), ['logo', 'hours', 'email'])
  pass('setup checklist')

  assert.throws(() => assert.deepEqual(next(rateJobs), next(empty)))
  pass('control: a wrong expectation fails')
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
