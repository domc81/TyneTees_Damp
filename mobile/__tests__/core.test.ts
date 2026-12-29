import fs from 'fs'
import path from 'path'
import { fromLegacy, runChecks, toLegacy } from '@core'

const FIXTURE = path.resolve(__dirname, '../../parity/scenarios/full-coverage-damp.json')

test('the shared survey-core runs in the mobile toolchain', () => {
  const { wizard } = JSON.parse(fs.readFileSync(FIXTURE, 'utf8'))
  const rooms = wizard.rooms.map((r: object, i: number) => ({ id: `room-${i}`, ...r }))
  const capture = fromLegacy({ additional_works: wizard.additional_works } as never, rooms)
  const legacy = toLegacy(capture)

  expect(rooms.length).toBeGreaterThan(0)
  expect(legacy.rooms.map((r) => r.room_data)).toEqual(rooms.map((r: { room_data: object }) => r.room_data))
  expect(runChecks(capture, { photos: [] }).map((c) => c.id)).toContain('front_photo')
})
