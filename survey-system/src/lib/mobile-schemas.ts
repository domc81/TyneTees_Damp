// Shape validation for CaptureV2 as sent by the app. Unknown keys are preserved
// everywhere; fromLegacy() output for imported surveys must always pass.

import { z } from 'zod'

const num = z.number().finite()
const bag = z.record(z.unknown())
const obj = <T extends z.ZodRawShape>(shape: T) => z.object(shape).passthrough()
const issue = z.enum(['damp', 'condensation', 'timber_decay', 'woodworm'])

const scalar = z.union([num, z.string(), z.boolean()])
const fieldValue = z.union([scalar, z.array(z.union([scalar, bag, z.null()]))])

const workItem = obj({
  on: z.boolean(),
  wall_ids: z.array(z.string()).optional(),
  values: z.record(fieldValue),
  source: z.record(z.enum(['calculated', 'suggested', 'surveyor', 'ai'])),
})

const reading = obj({
  height_m: num,
  value: num,
  location: z.string().nullish(),
  depth_mm: num.nullish(),
  source: z.literal('ai').optional(),
  passthrough: bag.optional(),
})

const wall = obj({
  id: z.string().min(1),
  label: z.string(),
  length_m: num,
  height_m: num.optional(),
  affected: z.array(issue),
  has_wallpaper: z.boolean(),
  radiators: num,
  sockets: num,
  skirting_length: num.optional(),
  readings: z.array(reading),
  passthrough: bag.optional(),
})

const findings = z.record(z.union([scalar, z.array(z.string())])).optional()

export const roomSchema = obj({
  id: z.string().uuid(),
  name: z.string(),
  room_type: z.string().optional(),
  floor_level: z.string(),
  shape: obj({ length_m: num.optional(), width_m: num.optional(), height_m: num.optional() }),
  walls: z.array(wall),
  rh_reading: num.optional(),
  issues: z.array(issue),
  findings: obj({ damp: findings, condensation: findings, timber_decay: findings, woodworm: findings }),
  work: z.record(workItem),
  ai: bag.optional(),
  notes: z.string().optional(),
  raw_notes: z.string().optional(),
  passthrough: bag.optional(),
})

const external = obj({
  building_defects_found: z.boolean().nullish(),
  building_defects: z.array(z.string()).nullish(),
  custom_defects: z.array(bag).nullish(),
  wall_tie_concern: z.boolean().nullish(),
  cracking_concern: z.boolean().nullish(),
  notes: z.string().nullish(),
})

export const propertyWorksSchema = z.record(workItem)

export const captureSchema = obj({
  version: z.literal(2),
  site: obj({
    inspection_date: z.string(),
    weather: z.string(),
    temperature_c: num,
    property_type: z.string(),
    construction_type: z.string(),
    approx_build_year: z.string(),
    flat_floor_number: z.string().optional(),
  }),
  external,
  rooms: z.array(roomSchema).superRefine((rooms, ctx) => {
    const seen = new Set<string>()
    rooms.forEach((r, i) => {
      const id = String(r.id).toLowerCase()
      if (seen.has(id)) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: [i, 'id'], message: 'Duplicate room id' })
      }
      seen.add(id)
    })
  }),
  property_works: propertyWorksSchema,
  proposal_items: z.array(z.string()),
  limitations: z.array(z.string()),
  comments: z.string().optional(),
  travel: obj({ distance_from_office: num.optional(), num_men_travelling: num.optional() }),
  passthrough: bag.optional(),
})

export const saveBodySchema = obj({ capture: captureSchema })
