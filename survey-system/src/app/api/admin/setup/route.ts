import { NextResponse } from 'next/server'
import { buildChecklist, type SetupFacts } from '@/components/setup/checklist'
import { getCaller, officeDb, readAll } from '@/lib/office-db'
import { isUsed, usedProductKeys, type Material, type TemplateRef } from '@/lib/price-book'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const db = officeDb()
    const caller = await getCaller(db, ['admin', 'office'])
    if ('error' in caller) return NextResponse.json({ error: caller.error }, { status: caller.status })

    const [company, locations, surveyors, hours, email, labour, materials, templates] = await Promise.all([
      readAll<NonNullable<SetupFacts['company']>>('company_profile', (from, to) =>
        db
          .from('company_profile')
          .select('name, trading_name, phone_primary, email_primary, registered_address_line1, logo_url, terms_and_conditions')
          .range(from, to)
      ),
      readAll<{ id: string }>('company_locations', (from, to) =>
        db.from('company_locations').select('id').eq('is_active', true).range(from, to)
      ),
      readAll<{ id: string }>('user_profiles', (from, to) =>
        db.from('user_profiles').select('id').eq('is_surveyor', true).eq('is_active', true).range(from, to)
      ),
      readAll<{ surveyor_id: string }>('surveyor_availability', (from, to) =>
        db.from('surveyor_availability').select('surveyor_id').eq('is_active', true).range(from, to)
      ),
      // Only these keys: other rows in this table hold live API keys.
      readAll<{ key: string; value: string | null }>('platform_settings', (from, to) =>
        db
          .from('platform_settings')
          .select('key, value')
          .in('key', ['email_mode', 'platform_from_email', 'custom_from_email'])
          .range(from, to)
      ),
      readAll<{ config_value: string }>('pricing_config', (from, to) =>
        db.from('pricing_config').select('config_value').eq('config_key', 'hourly_labour_rate').range(from, to)
      ),
      readAll<Material>('materials_catalog', (from, to) =>
        db.from('materials_catalog').select('product_key, unit_cost, is_active').range(from, to)
      ),
      readAll<TemplateRef>('costing_line_templates', (from, to) =>
        db.from('costing_line_templates').select('cost_formula, base_unit_cost, formula_params, is_active').range(from, to)
      ),
    ])

    const used = usedProductKeys(templates)
    const items = buildChecklist({
      company: company[0] ?? null,
      locations: locations.length,
      surveyorIds: surveyors.map((s) => s.id),
      surveyorIdsWithHours: hours.map((h) => h.surveyor_id),
      emailSettings: Object.fromEntries(email.map((r) => [r.key, r.value])),
      labourRate: Number(labour[0]?.config_value ?? 0),
      zeroPricedMaterials: materials.filter((m) => isUsed(m, used) && !(Number(m.unit_cost) > 0)).length,
    })
    return NextResponse.json({ items })
  } catch (err) {
    console.error('[admin/setup] Failed:', err)
    return NextResponse.json({ error: 'The checklist could not be loaded' }, { status: 500 })
  }
}
