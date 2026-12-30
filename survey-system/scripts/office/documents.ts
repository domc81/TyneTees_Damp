/**
 * Server costing against the costing page's original math. Read-only on live data:
 * no writes, no LLM.   npx tsx scripts/office/documents.ts
 */
import assert from 'node:assert/strict'
import * as fs from 'fs'
import { setSupabaseOverride } from '../../src/lib/supabase-client'
import { applyDefaultSectionAdjustments, buildQuotationTotals, summarizeCosting, type QuotationTotalsInput } from '../../src/lib/costing-summary'
import {
  loadPricingConfig, loadSectionAdjustments, loadSectionDefaultAdjustments, loadSectionInclusions, loadSectionOptionalFlags,
  type CalculationResult,
} from '../../src/lib/pricing-data'
import { generateCostingFromSurvey } from '../../src/lib/survey-mapping'
import { loadWizardData } from '../../src/lib/survey-wizard-data'
import { calculateTravelOverhead } from '../../src/lib/travel-overhead'
import { computeCosting, CostingError } from '../../src/lib/server-costing'
import { MANIFEST, must, serviceClient } from '../mobile/env'

const db = serviceClient()
process.env.SUPABASE_SERVICE_ROLE_KEY = (db as any).supabaseKey
const ids = JSON.parse(fs.readFileSync(MANIFEST, 'utf8'))
const pence = (n: number) => Math.round(n * 100)

// The costing page's math as it stood before extraction. Do not tidy: it is the oracle.
function originalPage({ results: costingResults, adjustments: sectionAdjustments, inclusions: sectionInclusions, optionalFlags: sectionOptionalFlags, config: pricingConfig, distanceFromOffice, numMenTravelling }: QuotationTotalsInput) {
  let combinedLabourHours = 0
  for (const result of Object.values(costingResults)) {
    combinedLabourHours += result.lines.reduce((sum, line) => sum + line.result.labourHours, 0)
  }
  const travelOverhead = calculateTravelOverhead({
    totalLabourHours: combinedLabourHours,
    distanceFromOffice,
    numMenTravelling,
    hourlyLabourRate: pricingConfig['hourly_labour_rate'] ?? 30.63,
    vehicleCostPerMile: pricingConfig['vehicle_cost_per_mile'] ?? 0.50,
    productiveHoursPerDay: pricingConfig['productive_hours_per_day'] ?? 6.5,
    travelSpeedMph: pricingConfig['travel_speed_mph'] ?? 30,
  })
  const formatSectionName = (k: string) => k.split('_').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ')
  function isSectionIncluded(sectionKey: string): boolean {
    if (!sectionOptionalFlags[sectionKey]) return true
    return sectionInclusions[sectionKey] !== false
  }
  function sectionAdjustedTotal(sectionKey: string, baseTotal: number): number {
    return baseTotal * (1 + (sectionAdjustments[sectionKey] || 0) / 100)
  }
  const sitePrepResult = costingResults['site_preparation'] || null
  const perTypeResults: Record<string, CalculationResult> = {}
  for (const [key, value] of Object.entries(costingResults)) {
    if (key !== 'site_preparation') perTypeResults[key] = value
  }
  const surveyTypes = Object.keys(perTypeResults)
  const overheadAmount = travelOverhead?.totalOverheadCost || 0
  let mandatoryWorksTotal = 0
  let optionalIncludedTotal = 0
  if (sitePrepResult) {
    for (const [key, totals] of Object.entries(sitePrepResult.sectionTotals)) {
      mandatoryWorksTotal += sectionAdjustedTotal(key, totals.sectionTotal)
    }
  }
  for (const result of Object.values(perTypeResults)) {
    for (const [key, totals] of Object.entries(result.sectionTotals)) {
      const contribution = sectionAdjustedTotal(key, totals.sectionTotal)
      if (sectionOptionalFlags[key]) {
        if (isSectionIncluded(key)) optionalIncludedTotal += contribution
      } else {
        mandatoryWorksTotal += contribution
      }
    }
  }
  const combinedWorksTotal = mandatoryWorksTotal + optionalIncludedTotal
  const jobSubtotal = combinedWorksTotal + overheadAmount
  const jobVAT = jobSubtotal * (pricingConfig['vat_rate'] ?? 0.2)
  const jobGrandTotalIncVAT = jobSubtotal + jobVAT
  const DEPOSIT_CONFIG_KEYS: Record<string, string> = {
    damp: 'damp_deposit_pct', condensation: 'condensation_deposit_pct', timber: 'timber_deposit_pct', woodworm: 'woodworm_deposit_pct',
  }
  let depositPct = 0
  for (const type of surveyTypes) {
    const configKey = DEPOSIT_CONFIG_KEYS[type]
    if (configKey && pricingConfig[configKey] != null) depositPct = Math.max(depositPct, pricingConfig[configKey])
  }
  const depositAmount = mandatoryWorksTotal * depositPct
  const sectionPayloads: any[] = []
  let displayOrder = 0
  const push = (surveyType: string, result: CalculationResult) => {
    for (const [key, totals] of Object.entries(result.sectionTotals)) {
      const adjTotal = sectionAdjustedTotal(key, totals.sectionTotal)
      const adjFactor = 1 + (sectionAdjustments[key] || 0) / 100
      sectionPayloads.push({
        surveyType, sectionKey: key, displayName: formatSectionName(key), displayOrder: displayOrder++,
        materialTotal: totals.materialTotal * adjFactor, labourTotal: totals.labourTotal * adjFactor, sectionTotal: adjTotal,
        isOptional: sectionOptionalFlags[key] ?? false, isIncluded: isSectionIncluded(key),
      })
    }
  }
  if (sitePrepResult) push('site_preparation', sitePrepResult)
  for (const [surveyType, result] of Object.entries(perTypeResults)) push(surveyType, result)
  return {
    subtotalMandatory: mandatoryWorksTotal,
    subtotalOptional: optionalIncludedTotal,
    subtotalCombined: combinedWorksTotal,
    psoTotal: overheadAmount,
    vatRate: pricingConfig['vat_rate'] ?? 0.2,
    vatAmount: jobVAT,
    totalInclVat: jobGrandTotalIncVAT,
    depositPercentage: depositPct,
    depositAmount,
    sections: sectionPayloads,
  }
}

async function inputsFor(surveyId: string) {
  const { wizardData, rooms } = await loadWizardData(surveyId, db)
  const results = await generateCostingFromSurvey(surveyId, wizardData, rooms, { client: db })
  const types = Object.keys(results)
  const aw: any = wizardData.additional_works ?? {}
  const input: QuotationTotalsInput = {
    results,
    adjustments: { ...(await loadSectionDefaultAdjustments(types, db)), ...(await loadSectionAdjustments(surveyId, db)) },
    inclusions: await loadSectionInclusions(surveyId, db),
    optionalFlags: await loadSectionOptionalFlags(types, db),
    config: await loadPricingConfig(db),
    distanceFromOffice: aw.distance_from_office || 0,
    numMenTravelling: aw.num_men_travelling || 0,
  }
  return { input, wizardData, rooms, aw }
}

/** The harness path: default adjustments per line, then summarizeCosting. */
async function independentTotal(surveyId: string, config: Record<string, number>) {
  const { wizardData, rooms, aw } = await inputsFor(surveyId)
  const meta: any = {}
  for (const r of must(await db.from('costing_sections').select('section_key, is_optional, default_adjustment_pct')) as any[])
    meta[r.section_key] = { optional: !!r.is_optional, pct: Number(r.default_adjustment_pct ?? 0) }
  const results = await generateCostingFromSurvey(surveyId, wizardData, rooms, { client: db })
  applyDefaultSectionAdjustments(results, meta)
  // summarizeCosting defaults a missing crew to 1; the page uses 0
  return summarizeCosting(results, meta, config, { ...aw, num_men_travelling: aw.num_men_travelling || 0 }).totals.total_inc_vat
}

const line = (hours: number) => ({ result: { labourHours: hours } }) as any
const fake = (sections: Record<string, number>, hours: number): CalculationResult => ({
  lines: [line(hours)],
  sectionTotals: Object.fromEntries(Object.entries(sections).map(([k, v]) => [k, { materialTotal: v * 0.4, labourTotal: v * 0.6, sectionTotal: v }])),
  grandTotal: { materialTotal: 0, labourTotal: 0, total: 0 },
})

async function main() {
  // Any use of the shared singleton from here on is a failure
  setSupabaseOverride(new Proxy({}, { get: (_t, p) => { throw new Error(`singleton used: ${String(p)}`) } }) as any)

  const computed: [string, string, Awaited<ReturnType<typeof computeCosting>>][] = []
  for (const name of ['eq_damp', 'eq_condensation', 'eq_timber', 'eq_woodworm']) {
    computed.push([name, ids[name].survey_id, await computeCosting(ids[name].survey_id)])
  }
  console.log('PASS computeCosting never touches the singleton (4 surveys)')

  await assert.rejects(async () => {
    const { wizardData, rooms } = await loadWizardData(ids.eq_damp.survey_id, db)
    await generateCostingFromSurvey(ids.eq_damp.survey_id, wizardData, rooms)
  }, /singleton used/)
  console.log('PASS control: costing without a client fails')

  for (const [name, surveyId, c] of computed) {
    const { input } = await inputsFor(surveyId)
    assert.deepEqual(c.totals.payload, originalPage(input))
    const total = c.totals.payload.totalInclVat
    assert.equal(pence(total), pence(await independentTotal(surveyId, input.config)))
    console.log(`PASS ${name}: £${total.toFixed(2)} equals the original page math and the harness path`)
  }

  const synthetic: QuotationTotalsInput = {
    results: {
      damp: fake({ membrane: 1000, extras: 250 }, 30),
      site_preparation: fake({ preparation: 80 }, 3),
      timber: fake({ joists: 500 }, 8),
    },
    adjustments: { membrane: -5, preparation: 10 },
    inclusions: { extras: false },
    optionalFlags: { extras: true, membrane: false },
    config: { damp_deposit_pct: 0.3, timber_deposit_pct: 0.4, vat_rate: 0.2 },
    distanceFromOffice: 25,
    numMenTravelling: 0,
  }
  const built = buildQuotationTotals(synthetic).payload
  assert.deepEqual(built, originalPage(synthetic))
  assert.equal(built.subtotalMandatory, 950 + 88 + 500)
  assert.equal(built.subtotalOptional, 0)
  assert.notDeepEqual(buildQuotationTotals({ ...synthetic, inclusions: {} }).payload, built) // control
  console.log('PASS synthetic: saved adjustment, excluded optional section, no crew size')

  for (const table of ['pricing_config', 'materials_catalog', 'survey_rooms', 'costing_section_adjustments']) {
    const failing: typeof fetch = (input, init) =>
      String(input).includes(`/${table}?`) ? Promise.resolve(new Response('{"message":"injected"}', { status: 500 })) : fetch(input, init)
    await assert.rejects(computeCosting(ids.eq_damp.survey_id, { fetch: failing }), (e) => e instanceof CostingError && /could not be loaded/.test(e.message))
  }
  console.log('PASS a failed load raises CostingError instead of pricing with fallbacks')
}

main().catch((err) => {
  console.error('FAIL', err instanceof Error ? err.message : err)
  process.exit(1)
})
