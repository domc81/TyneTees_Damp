// Server-side costing of a survey, with the same totals as the costing page.

import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { buildQuotationTotals } from './costing-summary'
import {
  loadPricingConfig,
  loadSectionAdjustments,
  loadSectionDefaultAdjustments,
  loadSectionInclusions,
  loadSectionOptionalFlags,
} from './pricing-data'
import { generateCostingFromSurvey } from './survey-mapping'
import { loadWizardData } from './survey-wizard-data'

/** Message is shown to the office, so keep it plain English. */
export class CostingError extends Error {}

/**
 * Service-role client that records every failed request. The data loaders swallow
 * errors and return empties, so callers must check `failures` before trusting a result.
 * Once something has failed, `blockWrites` paths are refused.
 */
export function recordingClient(options?: {
  fetch?: typeof fetch
  ignore?: (url: string, status: number) => boolean
  blockWrites?: string
}): { db: SupabaseClient<any, any, any>; failures: string[] } {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) throw new Error('Missing SUPABASE_SERVICE_ROLE_KEY or SUPABASE_URL environment variables')

  const failures: string[] = []
  const send = options?.fetch ?? fetch
  const db = createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: {
      fetch: async (input, init) => {
        const target = String(input instanceof Request ? input.url : input)
        const method = init?.method ?? 'GET'
        const path = new URL(target).pathname
        if (failures.length && options?.blockWrites && method !== 'GET' && path.endsWith(options.blockWrites)) {
          throw new Error('Refused: earlier data could not be loaded')
        }
        try {
          const res = await send(input, { ...init, cache: 'no-store' })
          if (!res.ok && !options?.ignore?.(target, res.status)) failures.push(`${method} ${path} ${res.status}`)
          return res
        } catch (err) {
          failures.push(`${method} ${path} unreachable`)
          throw err
        }
      },
    },
  })
  return { db, failures }
}

const LOAD_FAILED = 'Prices could not be loaded. Try again.'

export async function computeCosting(surveyId: string, options?: { fetch?: typeof fetch }) {
  const { db, failures } = recordingClient(options)
  const assertLoaded = () => {
    if (failures.length) {
      console.error('[costing] failed requests:', failures.join(', '))
      throw new CostingError(LOAD_FAILED)
    }
  }

  const { wizardData, rooms } = await loadWizardData(surveyId, db)
  assertLoaded()

  const missing: string[] = []
  const results = await generateCostingFromSurvey(surveyId, wizardData, rooms, { client: db, missing })
  assertLoaded()

  if (missing.length > 0) {
    const items = Array.from(new Set(missing)).map((m) => m.replace(/_/g, ' ').replace(':', ': '))
    throw new CostingError(`These items have no price set: ${items.join(', ')}.`)
  }
  if (Object.keys(results).length === 0) {
    throw new CostingError('No work was recorded on this survey, so there is nothing to price.')
  }

  const types = Object.keys(results)
  const [saved, inclusions, optionalFlags, defaults, config] = await Promise.all([
    loadSectionAdjustments(surveyId, db),
    loadSectionInclusions(surveyId, db),
    loadSectionOptionalFlags(types, db),
    loadSectionDefaultAdjustments(types, db),
    loadPricingConfig(db),
  ])
  assertLoaded()
  if (Object.keys(config).length === 0) throw new CostingError(LOAD_FAILED)

  const adjustments: Record<string, number> = { ...defaults, ...saved }
  const distanceFromOffice = wizardData.additional_works?.distance_from_office || 0
  const totals = buildQuotationTotals({
    results,
    adjustments,
    inclusions,
    optionalFlags,
    config,
    distanceFromOffice,
    numMenTravelling: wizardData.additional_works?.num_men_travelling || 0,
  })
  if (!(totals.payload.totalInclVat > 0)) {
    throw new CostingError('The total for this survey came to nothing, so no quote was made. Check the quantities.')
  }

  return { totals, sections: totals.payload.sections, results, missing, adjustments, distanceFromOffice }
}
