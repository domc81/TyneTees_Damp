import { getSupabase } from '@/lib/supabase-client'
import { usedProductKeys, type Material, type PriceBookData, type TemplateRef } from '@/lib/price-book'

/** Reads with the signed-in session. Throws, so a failed read never shows as an empty price list. */
export async function loadPriceBook(): Promise<PriceBookData> {
  const db = getSupabase()
  const [config, materials, templates] = await Promise.all([
    db.from('pricing_config').select('config_key, config_value'),
    db
      .from('materials_catalog')
      .select('id, name, supplier, unit_cost, unit, unit_size, category, product_key, is_active')
      .order('category')
      .order('name'),
    db.from('costing_line_templates').select('cost_formula, base_unit_cost, formula_params, is_active'),
  ])
  const error = config.error ?? materials.error ?? templates.error
  if (error) throw new Error(error.message)
  if (!config.data?.length || !templates.data?.length) throw new Error('No prices came back')

  return {
    config: Object.fromEntries(config.data.map((r) => [r.config_key, Number(r.config_value)])),
    materials: (materials.data as Material[]).map((m) => ({ ...m, unit_cost: Number(m.unit_cost) })),
    used: usedProductKeys(templates.data as TemplateRef[]),
  }
}
