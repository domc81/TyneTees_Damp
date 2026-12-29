/**
 * Choice lists against their sources: one option per union member in the types
 * files, and labels equal to what the web shows.
 *   npx tsx scripts/core/options.ts
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import ts from 'typescript'
import * as options from '../../src/lib/survey-core/options'
import { PHOTO_VISIBILITY_OPTIONS } from '../../src/types/survey-photo.types'
import * as web from '../../src/types/survey-wizard.types'

const src = (file: string) => readFileSync(resolve(__dirname, '../../src', file), 'utf8')

function members(file: string, name: string): string[] {
  const source = ts.createSourceFile(file, src(file), ts.ScriptTarget.Latest, true)
  let out: string[] = []
  source.forEachChild((node) => {
    if (ts.isTypeAliasDeclaration(node) && node.name.text === name && ts.isUnionTypeNode(node.type)) {
      out = node.type.types.map((t) => ((t as ts.LiteralTypeNode).literal as ts.StringLiteral).text)
    }
  })
  assert.ok(out.length, `union ${name} not found`)
  return out.sort()
}

/** Throws unless there is exactly one option per union member. */
function exact(list: { value: string }[], union: string[]) {
  assert.deepEqual(list.map((o) => o.value).sort(), union)
}

const WIZARD = 'types/survey-wizard.types.ts'
for (const [list, union] of [
  [options.BUILDING_DEFECTS, 'BuildingDefect'],
  [options.CUSTOM_DEFECT_LOCATIONS, 'CustomDefectLocation'],
  [options.DEFECT_URGENCIES, 'DefectUrgency'],
  [options.WEATHER, 'WeatherCondition'],
  [options.PROPERTY_TYPES, 'PropertyType'],
  [options.CONSTRUCTION_TYPES, 'ConstructionType'],
  [options.FLOOR_LEVELS, 'FloorLevel'],
] as [{ value: string }[], string][]) exact(list, members(WIZARD, union))
exact(options.PHOTO_VISIBILITIES, members('types/survey-photo.types.ts', 'PhotoVisibility'))

const rooms = members(WIZARD, 'RoomType')
for (const r of options.ROOM_NAMES) assert.ok(rooms.includes(r.room_type), r.name)
assert.equal(new Set(options.ROOM_NAMES.map((r) => r.name)).size, options.ROOM_NAMES.length)

assert.deepEqual(options.BUILDING_DEFECTS, web.BUILDING_DEFECTS)
assert.equal(options.BUILDING_DEFECTS.length, 18)
assert.deepEqual(options.PHOTO_VISIBILITIES, PHOTO_VISIBILITY_OPTIONS)
const external = src('components/wizard/ExternalInspectionStep.tsx')
for (const o of options.DEFECT_URGENCIES) {
  assert.ok(external.includes(`<option value="${o.value}">${o.label}</option>`), o.label)
}

// Must-fail controls.
assert.throws(() => exact(options.WEATHER.slice(1), members(WIZARD, 'WeatherCondition')))
assert.throws(() => exact([...options.WEATHER, options.WEATHER[0]], members(WIZARD, 'WeatherCondition')))
console.log('OPTIONS PASS')
