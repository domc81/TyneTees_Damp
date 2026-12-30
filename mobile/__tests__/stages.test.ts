import { blockers, nextStage, progress, surveyStages, warnings } from '../lib/stages'
import { blank } from './helpers/server'

const front = [{ step: 'site_details', category: 'property_front' }]
const states = (s: ReturnType<typeof surveyStages>) => s.map((x) => x.state)

test('a blank survey has nothing done and rooms do not read as complete', () => {
  const stages = surveyStages(blank(), [])
  expect(stages.map((s) => s.id)).toEqual(['property', 'outside', 'rooms', 'whole', 'check'])
  expect(states(stages)).toEqual(['todo', 'todo', 'todo', 'todo', 'todo'])
  expect(stages[0].summary).toBe('Front photo needed')
  expect(stages[2].summary).toBe('No rooms yet')
  expect(nextStage(stages)!.id).toBe('property')
})

test('stages complete; check is done only once submitted', () => {
  const capture = blank()
  Object.assign(capture.site, { property_type: 'terraced', construction_type: 'brick', approx_build_year: '1920s' })
  capture.external.urgency = 'green' as never
  capture.travel = { distance_from_office: 12, num_men_travelling: 2 }
  capture.rooms = [
    { id: 'r1', name: 'Hall', floor_level: 'ground', shape: {}, walls: [], issues: [], findings: {}, work: {} },
  ]
  const stages = surveyStages(capture, front)
  expect(states(stages)).toEqual(['done', 'done', 'done', 'done', 'todo'])
  expect(stages[4].summary).toBe('Ready to submit')
  expect(progress(stages)).toEqual({ done: 4, total: 5 })
  expect(nextStage(surveyStages(capture, front, true))).toBeNull()

  capture.rooms[0].issues = ['damp']
  const rooms = surveyStages(capture, front)[2]
  expect(rooms).toMatchObject({ state: 'started', summary: '1 room · 1 thing left' })
  expect(rooms.outstanding[0].roomId).toBe('r1')
})

test('missing property answers belong to Property, not Whole property', () => {
  const capture = blank()
  capture.travel = { distance_from_office: 12, num_men_travelling: 2 }
  const [property, , , whole] = surveyStages(capture, front)
  expect(property).toMatchObject({ state: 'started', summary: '3 things left' })
  expect(whole.state).toBe('done')
})

test('every blocker is listed once, and the count matches', () => {
  const stages = surveyStages(blank(), [])
  const ids = blockers(stages).map((c) => c.id)
  expect(ids).toEqual(expect.arrayContaining(['outside:urgency', 'no_rooms', 'front_photo']))
  expect(new Set(ids).size).toBe(ids.length)
  expect(stages[4].summary).toBe(`${ids.length} things left`)
  expect(stages[1]).toMatchObject({ summary: 'Not checked yet', outstanding: [{ id: 'outside:urgency' }] })
  expect(stages[2].outstanding.map((c) => c.id)).toEqual(['no_rooms'])
  expect(warnings(stages).every((c) => c.severity === 'warn')).toBe(true)
})

test('a submitted survey has nothing blocking and every stage done', () => {
  const stages = surveyStages(blank(), [], true)
  expect(blockers(stages)).toEqual([])
  expect(stages.map((s) => s.state)).toEqual(['done', 'done', 'done', 'done', 'done'])
  expect(stages[4].summary).toBe('Submitted')
})
