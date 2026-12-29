import { runChecks, type CaptureV2, type CheckItem } from '@core'
import type { CheckPhoto } from '@core/checks'

export type StageId = 'property' | 'outside' | 'rooms' | 'whole' | 'check'
export type StageState = 'todo' | 'started' | 'done'

export interface Stage {
  id: StageId
  title: string
  state: StageState
  summary: string
  /** Blocks and warnings for this stage; only blocks stop it being done. */
  outstanding: CheckItem[]
}

const TITLES: Record<StageId, string> = {
  property: 'Property',
  outside: 'Outside',
  rooms: 'Rooms',
  whole: 'Whole property',
  check: 'Check & submit',
}

const REQUIRED_SITE = [
  ['property_type', 'Choose the property type.'],
  ['construction_type', 'Choose the construction type.'],
  ['approx_build_year', 'Enter the approximate build year.'],
] as const

function stageOf(check: CheckItem): StageId {
  if (check.id === 'front_photo' || check.id.startsWith('property:')) return 'property'
  if (check.roomId) return 'rooms'
  if (check.id.startsWith('non_finite')) {
    if (check.field?.startsWith('capture.site')) return 'property'
    if (check.field?.startsWith('capture.external')) return 'outside'
    if (check.field?.startsWith('capture.rooms')) return 'rooms'
  }
  return 'whole'
}

const things = (n: number) => `${n} ${n === 1 ? 'thing' : 'things'} left`

export function surveyStages(capture: CaptureV2, photos: CheckPhoto[], completed = false): Stage[] {
  const checks = runChecks(capture, { photos })
  for (const [field, message] of REQUIRED_SITE) {
    if (!capture.site[field]) checks.push({ id: `property:${field}`, severity: 'block', message, field })
  }
  const of = (id: StageId) => checks.filter((c) => stageOf(c) === id)
  const blocks = (list: CheckItem[]) => list.filter((c) => c.severity === 'block').length

  const stage = (id: StageId, done: boolean, started: boolean, summary: string): Stage => ({
    id,
    title: TITLES[id],
    state: done ? 'done' : started ? 'started' : 'todo',
    summary,
    outstanding: of(id),
  })

  const { site, external: out, travel } = capture
  const property = of('property')
  const needsPhoto = property.some((c) => c.id === 'front_photo')
  const propertyStarted =
    !needsPhoto ||
    !!(site.property_type || site.construction_type || site.approx_build_year || site.weather || site.temperature_c)

  const outsideBlocks = blocks(of('outside'))
  const rated = !!out.urgency
  const outsideStarted =
    rated ||
    !!(
      out.building_defects_found ||
      out.building_defects?.length ||
      out.custom_defects?.length ||
      out.wall_tie_concern ||
      out.cracking_concern ||
      out.notes ||
      out.raw_notes
    )

  const rooms = capture.rooms.length
  const roomBlocks = blocks(of('rooms'))
  const roomCount = `${rooms} ${rooms === 1 ? 'room' : 'rooms'}`

  const wholeBlocks = blocks(of('whole'))
  const wholeStarted =
    travel.distance_from_office !== undefined ||
    travel.num_men_travelling !== undefined ||
    Object.values(capture.property_works).some((w) => w.on) ||
    !!(capture.proposal_items.length || capture.limitations.length || capture.comments)

  const stages = [
    stage(
      'property',
      blocks(property) === 0,
      propertyStarted,
      needsPhoto ? 'Front photo needed' : blocks(property) ? things(blocks(property)) : 'Complete'
    ),
    stage(
      'outside',
      rated && outsideBlocks === 0,
      outsideStarted,
      outsideBlocks ? things(outsideBlocks) : rated ? 'Complete' : outsideStarted ? 'Overall rating needed' : 'Not checked yet'
    ),
    stage(
      'rooms',
      rooms > 0 && roomBlocks === 0,
      rooms > 0,
      !rooms ? 'No rooms yet' : roomBlocks ? `${roomCount} · ${things(roomBlocks)}` : roomCount
    ),
    stage('whole', wholeBlocks === 0, wholeStarted, wholeBlocks ? things(wholeBlocks) : 'Complete'),
  ]

  const left = blocks(checks) + (rooms ? 0 : 1) + (rated ? 0 : 1)
  stages.push(
    stage('check', completed, false, completed ? 'Submitted' : left ? things(left) : 'Ready to submit')
  )
  return stages
}

export const nextStage = (stages: Stage[]): Stage | null => stages.find((s) => s.state !== 'done') ?? null

export const progress = (stages: Stage[]) => ({
  done: stages.filter((s) => s.state === 'done').length,
  total: stages.length,
})
