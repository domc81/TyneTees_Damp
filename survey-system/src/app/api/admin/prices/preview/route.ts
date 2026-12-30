import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { getCaller, officeDb, readAll } from '@/lib/office-db'
import { previewPrices } from '@/lib/price-preview'

export const dynamic = 'force-dynamic'

const Value = z.number().finite().min(0).max(100000)
const Body = z
  .object({
    config: z.record(z.string(), Value).default({}),
    materials: z.record(z.string().uuid(), Value).default({}),
  })
  .strict()
  .refine((b) => Object.keys(b.config).length + Object.keys(b.materials).length <= 200, { message: 'Too many changes' })

export async function POST(request: NextRequest) {
  try {
    const db = officeDb()
    const caller = await getCaller(db, ['admin', 'office'])
    if ('error' in caller) return NextResponse.json({ error: caller.error }, { status: caller.status })

    const parsed = Body.safeParse(await request.json().catch(() => null))
    if (!parsed.success) return NextResponse.json({ error: 'Invalid request' }, { status: 400 })

    const [keys, materials] = await Promise.all([
      readAll<{ config_key: string }>('pricing_config', (from, to) => db.from('pricing_config').select('config_key').range(from, to)),
      readAll<{ id: string }>('materials_catalog', (from, to) => db.from('materials_catalog').select('id').range(from, to)),
    ])
    const knownKeys = new Set(keys.map((r) => r.config_key))
    const knownIds = new Set(materials.map((r) => r.id))
    if (
      Object.keys(parsed.data.config).some((k) => !knownKeys.has(k)) ||
      Object.keys(parsed.data.materials).some((id) => !knownIds.has(id))
    ) {
      return NextResponse.json({ error: 'Invalid request' }, { status: 400 })
    }

    const jobs = await previewPrices(parsed.data, {
      url: process.env.NEXT_PUBLIC_SUPABASE_URL!,
      key: process.env.SUPABASE_SERVICE_ROLE_KEY!,
    })
    return NextResponse.json({ jobs })
  } catch (err) {
    console.error('[admin/prices/preview] Failed:', err)
    return NextResponse.json({ error: 'The example jobs could not be priced' }, { status: 500 })
  }
}
