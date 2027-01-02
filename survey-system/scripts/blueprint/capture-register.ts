/**
 * Capture register: every input the product takes, read from the code: the
 * surveyor app (below) and the office web platform, admin pages, sign-in and
 * customer quote page (web-register.ts).
 *
 *   cd survey-system && npx tsx scripts/blueprint/capture-register.ts
 *
 * Writes docs/blueprint/capture-register.json and the "Capture register"
 * section of docs/blueprint/DATA.md (between the two markers). Nothing here is
 * typed by hand except NEW_FROM_DECISIONS, which lists inputs the owner has
 * decided on that the code does not have yet.
 *
 * Four sources (the fourth is web-register.ts: the web's own controls):
 *  1. The work catalogue (src/lib/survey-core/catalogue): works, their figures, findings.
 *  2. The app's own screens (mobile/): every control with a label, in source order.
 *  3. The costing itself: each catalogue input is changed in the full-coverage
 *     parity jobs and the priced lines that move are looked up in the workbook
 *     cell maps (parity/oracle/cellmaps). That is the "workbook cell" column.
 *
 * Read-only against the database. Changes no survey, price or template.
 */
import * as fs from 'fs'
import * as path from 'path'
import ts from 'typescript'
import { createClient } from '@supabase/supabase-js'
import { setSupabaseOverride } from '../../src/lib/supabase-client'
import { loadPricingConfig } from '../../src/lib/pricing-data'
import { CATALOGUE, FINDINGS, type WorkField, type WorkItem } from '../../src/lib/survey-core/catalogue'
import * as coreLists from '../../src/lib/survey-core'
import { PHOTO_CATEGORIES } from '../../src/types/survey-photo.types'

// Every list the app screens draw their choices from
const core: Record<string, any> = { ...coreLists, PHOTO_CATEGORIES }
import { webRows, WEB_NOT_CAPTURE, WEB_PLACES } from './web-register'
import { actionRows, ACTION_NOT_READ } from './action-register'
import { APP_FILES, APP_NOT_READ } from './app-files'
import { buildRooms, buildWizardData, costSurvey, loadSectionMeta, type Scenario } from '../parity/run-engine'

const REPO = path.resolve(__dirname, '../../..')
const PARITY = path.join(REPO, 'parity')
const MOBILE = path.join(REPO, 'mobile')
const OUT_JSON = path.join(REPO, 'docs/blueprint/capture-register.json')
const DATA_MD = path.join(REPO, 'docs/blueprint/DATA.md')
const CREDS_FILE = '/home/dominic/.credentials/.ttdp-supabase-credentials'
const START = '<!-- capture-register:start -->'
const END = '<!-- capture-register:end -->'

export interface Row {
  stage: string
  screen: string
  order: number
  group: string
  label: string
  unit: string
  how: string
  required: string
  cell: string
  source: string
  isNew: boolean
}

// ---------------------------------------------------------------------------
// Inputs the owner has decided on that are not in the code yet. The only
// hand-written rows; each names its decision in docs/blueprint/DECISIONS.md.
// ---------------------------------------------------------------------------
const NEW_FROM_DECISIONS: Omit<Row, 'order' | 'isNew'>[] = [
  { stage: 'Room', screen: 'M05a Room plan', group: 'Room shape', label: 'Room shape: rectangle, L-shape, with alcoves, with a bay', unit: '', how: 'chosen', required: 'no', cell: 'none: picture only (D39)', source: 'D38, D40' },
  { stage: 'Room', screen: 'M05a Room plan', group: 'Room shape', label: 'Which wall the bay or alcove is on', unit: '', how: 'chosen', required: 'no', cell: 'none: picture only (D39)', source: 'D40' },
  { stage: 'Room', screen: 'M05a Room plan', group: 'Plan features', label: 'Door, placed on a wall', unit: '', how: 'placed on the plan', required: 'no', cell: 'none: reference only (D38)', source: 'D37, D38' },
  { stage: 'Room', screen: 'M05a Room plan', group: 'Plan features', label: 'Window, placed on a wall', unit: '', how: 'placed on the plan', required: 'no', cell: 'none: reference only (D38)', source: 'D37, D38' },
  { stage: 'Room', screen: 'M05a Room plan', group: 'Plan features', label: 'Fireplace, placed on a wall', unit: '', how: 'placed on the plan', required: 'no', cell: 'none: reference only (D38)', source: 'D37, D38' },
  { stage: '3 Rooms', screen: 'M05b Place the rooms', group: 'Floor map', label: 'Where each room sits on its floor, beside the others', unit: '', how: 'placed on the floor map', required: 'not decided', cell: 'none: picture only. Draws the sketch plan in the report (D56)', source: 'D56' },
  { stage: '4 Whole property', screen: 'M04d Whole property', group: 'Floor protection boards', label: 'Where the boards go (for the installers)', unit: '', how: 'typed, free text', required: 'no', cell: 'none: never priced (D45)', source: 'D45' },
  { stage: '4 Whole property', screen: 'M04d Whole property', group: 'Asbestos tests', label: 'Asbestos tests priced on every job, timber and woodworm included (the input exists; the price line on those two is new)', unit: 'tests', how: 'typed, count', required: 'no', cell: 'none in the Timber or Woodworm workbook: a recorded exception to the workbook match (D50). Damp F132, Condensation F78 today', source: 'D50' },
  { stage: 'Office', screen: 'W09 Costing', group: 'Asbestos Testing', label: 'Price for this job (the asbestos test, set by the office)', unit: '£', how: 'typed by the office', required: 'yes, where a test was asked for: starts empty (D52) and Review and send says "The asbestos test has no price yet" until it is typed (D53)', cell: 'none: a recorded exception to the workbook match on every survey type (D51). Damp F132 and Condensation F78 hold a fixed price today', source: 'D51' },
  { stage: 'Office', screen: 'W04 Job page', group: 'A quote that has passed its date', label: 'Extend quote (on the job page, once the quote has run out)', unit: '', how: 'pressed', required: 'no', cell: 'changes: gives the unanswered quote a fresh validity period starting today and adds a line to the job history, with nothing sent to the customer (D63)', source: 'D63' },
  { stage: 'Office', screen: 'W01 Today', group: 'A quote that has passed its date', label: 'Extend quote (on a card that reads "Quote ran out on ...")', unit: '', how: 'pressed', required: 'no', cell: 'changes: gives the unanswered quote a fresh validity period starting today, and the card goes, with nothing sent to the customer (D63)', source: 'D63' },
  { stage: 'Office', screen: 'W09 Costing', group: 'Office-added line', label: 'A priced line the office adds before the quote is sent (what it is, price)', unit: '£', how: 'typed by the office', required: 'no', cell: 'none: outside the workbooks (D45)', source: 'D45' },
]

// ---------------------------------------------------------------------------
// 2. The app's screens
// ---------------------------------------------------------------------------
const SCREEN_FILES: { file: string; stage: string; screen: string }[] = [
  { file: 'components/stages/Property.tsx', stage: '1 Property', screen: 'M04a Property' },
  { file: 'components/stages/Outside.tsx', stage: '2 Outside', screen: 'M04b Outside' },
  { file: 'components/capture/CustomDefectSheet.tsx', stage: '2 Outside', screen: 'M04b Outside: something else' },
  { file: 'components/stages/Rooms.tsx', stage: '3 Rooms', screen: 'M04c Rooms' },
  { file: 'app/survey/[id]/room/[roomId].tsx', stage: 'Room', screen: 'M05 Room: page' },
  { file: 'components/room/Dimensions.tsx', stage: 'Room', screen: 'M05 Room: sizes' },
  { file: 'components/room/Issues.tsx', stage: 'Room', screen: 'M05 Room: issues' },
  { file: 'components/room/RoomSheets.tsx', stage: 'Room', screen: 'M05 Room: sheets' },
  { file: 'components/room/WallSheet.tsx', stage: 'Room', screen: 'M05 Room: one wall' },
  { file: 'components/stages/Whole.tsx', stage: '4 Whole property', screen: 'M04d Whole property: travel' },
  { file: 'components/check/Extras.tsx', stage: '5 Check', screen: 'M04e Check: what goes on the report' },
  { file: 'app/survey/[id]/photo/[photoId].tsx', stage: 'Photo', screen: 'M07 Photo' },
  { file: 'app/surveys.tsx', stage: 'App', screen: 'M02 All surveys' },
  { file: 'app/account.tsx', stage: 'App', screen: 'M09 Account' },
  { file: 'app/sign-in.tsx', stage: 'App', screen: 'M10 Sign in' },
]

// Files that hold a control but are not survey capture, each with its reason.
// Any other file with a control that is not in SCREEN_FILES stops the script.
const NOT_CAPTURE: Record<string, string> = {
  'components/capture/NumberField.tsx': 'the control itself',
  'components/capture/Stepper.tsx': 'the control itself',
  'components/ui/Chip.tsx': 'the control itself',
  'components/works/FieldControl.tsx': 'draws the catalogue fields (section 1)',
  'components/works/WorkBody.tsx': 'draws the catalogue fields (section 1)',
  'components/works/WorkList.tsx': 'draws the catalogue works (section 1)',
}

function checkCoverage() {
  const tags = new RegExp(`<(${Object.keys(CONTROLS).join('|')})\\b`)
  const known = new Set([...SCREEN_FILES.map((f) => f.file), ...Object.keys(NOT_CAPTURE)])
  const walk = (dir: string): string[] => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : e.name.endsWith('.tsx') ? [path.join(dir, e.name)] : []))
  const missed = [...walk(path.join(MOBILE, 'app')), ...walk(path.join(MOBILE, 'components'))]
    .filter((f) => tags.test(fs.readFileSync(f, 'utf8')))
    .map((f) => path.relative(MOBILE, f))
    .filter((f) => !known.has(f))
  if (missed.length) throw new Error(`App files with inputs the register does not read: ${missed.join(', ')}`)
}

const CONTROLS: Record<string, string> = {
  NumberField: 'typed, number',
  TextField: 'typed, text',
  NotesField: 'typed or spoken',
  ChipGroup: 'chosen',
  Segmented: 'chosen',
  TrafficLight: 'chosen',
  DefectTile: 'chosen',
  IssueTile: 'chosen',
  Chip: 'chosen',
  ChoiceChip: 'chosen',
  SwitchCard: 'switch',
  Stepper: 'typed, count',
  StepCapsule: 'typed, count',
  DayPicker: 'chosen, date',
  PhotoStrip: 'photo',
  MeterCamera: 'read by camera, then confirmed',
  Elevation: 'tapped on the wall drawing',
  NumberPad: 'typed, number',
}
const WRAPPERS = new Set(['Field', 'Question', 'Section', 'Card', 'Sheet'])

function attr(el: ts.JsxOpeningLikeElement, name: string): string | undefined {
  for (const a of el.attributes.properties) {
    if (!ts.isJsxAttribute(a) || a.name.getText() !== name || !a.initializer) continue
    if (ts.isStringLiteral(a.initializer)) return a.initializer.text
    if (ts.isJsxExpression(a.initializer) && a.initializer.expression) {
      const e = a.initializer.expression
      if (ts.isStringLiteral(e) || ts.isNoSubstitutionTemplateLiteral(e)) return e.text
      return `{${e.getText().replace(/\s+/g, ' ').slice(0, 60)}}`
    }
  }
  return undefined
}


// ---------------------------------------------------------------------------
// Words for controls whose label is built in code. Every word is read from the
// code: a list exported by survey-core, or a literal in the named app file.
// Text in [square brackets] marks a control that shows no words of its own.
// ---------------------------------------------------------------------------
function parse(file: string) {
  const full = path.join(MOBILE, file)
  return ts.createSourceFile(full, fs.readFileSync(full, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
}
/** The value of a top-level const written as a plain literal in an app file. */
function literal(file: string, name: string): any {
  const sf = parse(file)
  let out: any
  const visit = (n: ts.Node) => {
    if (ts.isVariableDeclaration(n) && n.name.getText() === name && n.initializer) {
      const text = n.initializer.getText().replace(/\b(icon|Icon):\s*[A-Za-z]+,?/g, '')
      out = new Function(`return ${ts.transpile(`(${text})`).trim().replace(/;$/, '')}`)()
    }
    ts.forEachChild(n, visit)
  }
  visit(sf)
  if (out === undefined) throw new Error(`${name} not found as a literal in mobile/${file}`)
  return out
}
const labelsOf = (list: any): string[] => (Array.isArray(list) ? list.map((o) => o?.label ?? o?.name ?? String(o)) : [])
/** Choices of a ChipGroup: a survey-core list, or a literal list in the same file. */
function choices(file: string, ident: string): string[] {
  const fromCore = (core as any)[ident]
  if (fromCore) return labelsOf(fromCore)
  if (ident === 'FLOORS') return labelsOf((core as any).FLOOR_LEVELS)
  try {
    return labelsOf(literal(file, ident))
  } catch {
    // A list built from a survey-core list, e.g. `const eras = ... BUILD_ERAS ...`
    const text = fs.readFileSync(path.join(MOBILE, file), 'utf8')
    const made = new RegExp(`(?:const|let)\\s+${ident}\\s*=\\s*([^\\n]+)`).exec(text)?.[1] ?? ''
    for (const name of made.match(/[A-Z][A-Z_]{2,}/g) ?? []) {
      const list = (core as any)[name]
      if (Array.isArray(list)) return labelsOf(list)
      if (list && typeof list === 'object') {
        return Object.entries(list).map(([step, items]) => `${step.replace(/_/g, ' ')}: ${labelsOf((items as any[]).filter((c) => c.value !== 'external_defect')).join(' / ')}`)
      }
    }
    return []
  }
}

type Made = { group?: string; label: string; how?: string; unit?: string }
/** Rows for a control the generic reader cannot name. 'drop' = already listed elsewhere. */
function resolve(file: string, tag: string, testID: string, here: string): Made[] | 'drop' | undefined {
  const base = path.basename(file)
  const issues = () => Object.values(literal('components/ui/IssueBadge.tsx', 'ISSUE_META')).map((m: any) => m.name as string)
  if (base === 'Outside.tsx' && tag === 'DefectTile' && testID.includes('defect-${value}')) {
    const groups: { title: string; values: string[] }[] = literal(file, 'GROUPS')
    const defects: { value: string; label: string }[] = (core as any).BUILDING_DEFECTS
    const grouped = new Set(groups.flatMap((g) => g.values))
    const other = defects.filter((d) => !grouped.has(d.value)).map((d) => d.value)
    return [...groups, ...(other.length ? [{ title: 'Other', values: other }] : [])].flatMap((g) =>
      g.values.map((v) => ({ group: `What did you see? ${g.title}`, label: defects.find((d) => d.value === v)?.label ?? v }))
    )
  }
  if (base === 'Outside.tsx' && tag === 'PhotoStrip' && testID.includes('photos-${value}')) return [{ group: 'What did you see?', label: '[photos, under each defect chosen]' }]
  if (base === 'Outside.tsx' && tag === 'PhotoStrip' && testID.includes('custom-strip')) return [{ group: 'What did you see?', label: '[photos, under each "Something else" defect]' }]
  if (base === 'Outside.tsx' && tag === 'TrafficLight') return undefined
  if (base === 'Property.tsx' && tag === 'StepCapsule') return 'drop' // the two arrows of the day picker, listed with it
  if (tag === 'DayPicker') {
    const text = fs.readFileSync(path.join(MOBILE, file), 'utf8')
    const prev = /prevLabel="([^"]+)"/.exec(text)?.[1]
    const next = /nextLabel="([^"]+)"/.exec(text)?.[1]
    return [{ group: here, label: `[survey date] ${prev} / ${next}` }]
  }
  if (base === 'Dimensions.tsx' && tag === 'NumberPad') return 'drop' // the keypad for Length, Width, Height above
  if (base === 'Issues.tsx' && tag === 'IssueTile') return issues().map((label) => ({ group: "What's wrong here?", label }))
  if (base === 'Issues.tsx' && testID === '{testID}') return 'drop' // draws the catalogue findings, listed per issue below
  if (base === 'WallSheet.tsx' && tag === 'IssueTile') return issues().map((label) => ({ group: here, label }))
  if (base === 'WallSheet.tsx' && tag === 'Chip' && testID.includes('preset-')) {
    const presets: number[] = literal(file, 'PRESETS')
    return [{ group: 'Meter readings', label: '[height of the reading up the wall]', how: `chosen: ${presets.map((h) => `${h} m`).join(' / ')}` }]
  }
  if (base === 'WallSheet.tsx' && tag === 'NumberPad') return [{ group: 'Meter readings', label: 'Reading at (the height chosen) m', unit: '% WME' }]
  if (tag === 'MeterCamera') return [{ group: 'Meter readings', label: '[camera reads the meter; the surveyor confirms the figure]' }]
  if (base === 'RoomSheets.tsx' && tag === 'Chip') return [{ group: '', label: here, how: `chosen: ${labelsOf((core as any).ROOM_NAMES).join(' / ')}` }]
  if (base === 'Extras.tsx' && tag === 'ChoiceChip') {
    const text = fs.readFileSync(path.join(MOBILE, file), 'utf8')
    const out: Made[] = []
    for (const m of text.matchAll(/<Picks[\s\S]*?title="([^"]+)"[\s\S]*?items=\{([A-Z_]+)\}/g)) {
      for (const label of labelsOf((core as any)[m[2]])) out.push({ group: m[1], label })
    }
    return out
  }
  return undefined
}

// ---------------------------------------------------------------------------
// Required, for the screens: what the app's own checks refuse to send without.
// The words are the check's own message, got by running the checks.
// ---------------------------------------------------------------------------
function blockers(): Record<string, string> {
  const run = (capture: any) => (core as any).runChecks(capture, { photos: [] }) as { id: string; severity: string; message: string; field?: string }[]
  const empty = { version: 2, site: {}, external: {}, rooms: [], property_works: {}, proposal_items: [], limitations: [], travel: {} }
  const wall = { id: 'w1', label: 'Wall 1', length_m: 3, affected: ['damp'], has_wallpaper: true, radiators: 0, sockets: 0, readings: [] }
  const room = { id: 'r1', name: 'Room', floor_level: 'ground', room_type: 'other', issues: ['damp'], findings: {}, walls: [wall], shape: {}, work: {} }
  const out: Record<string, string> = {}
  for (const c of [...run(empty), ...run({ ...empty, rooms: [room] })]) {
    if (c.severity !== 'block') continue
    const code = c.id.split(':')[0] + (c.id.startsWith('travel') ? `:${c.field}` : '')
    out[code] = c.message.replace(/^Room: /, '')
  }
  return out
}
const REQUIRED_ROW: Record<string, (r: Row) => boolean> = {
  front_photo: (r) => r.source.includes('Property.tsx') && r.label === 'Front of the property',
  no_rooms: (r) => r.source.includes('RoomSheets.tsx') && r.label === 'Which room?',
  'travel:distance_from_office': (r) => r.source.includes('Whole.tsx') && /far/.test(r.label),
  'travel:num_men_travelling': (r) => r.source.includes('Whole.tsx') && /people/.test(r.label),
  no_finding: (r) => r.source.includes('Issues.tsx') && r.group === "What's wrong here?" && r.how === 'chosen',
  wall_reading: (r) => r.source.includes('WallSheet.tsx') && r.label.startsWith('Reading at'),
  wall_height: (r) => r.source.includes('WallSheet.tsx') && r.label === 'Height',
}
function fillRequired(rows: Row[]) {
  const found = blockers()
  for (const r of rows) r.required = 'no'
  for (const [code, message] of Object.entries(found)) {
    const match = REQUIRED_ROW[code]
    if (!match) throw new Error(`The app blocks sending on "${code}" (${message}) and the register has no row for it`)
    const hit = rows.filter(match)
    if (!hit.length) throw new Error(`No register row matches the "${code}" check`)
    const when = code === 'no_finding' ? 'once chosen, something must be recorded for it' : code === 'wall_reading' ? 'yes, on every wall marked damp' : code === 'wall_height' ? 'yes, on a damp wall with wallpaper when the room has no height' : 'yes'
    for (const r of hit) r.required = `${when}. The app says: "${message}"`
  }
}

function screenRows(): Row[] {
  checkCoverage()
  const rows: Row[] = []
  for (const { file, stage, screen } of SCREEN_FILES) {
    const full = path.join(MOBILE, file)
    if (!fs.existsSync(full)) {
      rows.push({ stage, screen, order: 0, group: '', label: `SOURCE FILE MISSING: mobile/${file}`, unit: '', how: '', required: '', cell: '', source: `mobile/${file}`, isNew: false })
      continue
    }
    const sf = ts.createSourceFile(full, fs.readFileSync(full, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
    let order = 0
    const visit = (node: ts.Node, group: string) => {
      let here = group
      const open = ts.isJsxElement(node) ? node.openingElement : ts.isJsxSelfClosingElement(node) ? node : undefined
      if (open) {
        const tag = open.tagName.getText()
        const label = attr(open, 'label') ?? attr(open, 'title')
        if (WRAPPERS.has(tag) && label) here = label
        if ((tag === 'Heading' || (tag === 'Text' && attr(open, 'variant') === 'heading')) && ts.isJsxElement(node)) {
          const text = node.children.map((c) => c.getText()).join('').trim().replace(/&apos;/g, "'")
          if (text && !text.startsWith('{')) heading = text
        }
        if (CONTROLS[tag]) {
          const spoken = attr(open, 'accessibilityLabel')
          let name = label || spoken || ''
          // A control with no label of its own takes the line of text just above it
          if (!name && node.parent && ts.isJsxElement(node.parent)) {
            const before = node.parent.children.slice(0, node.parent.children.indexOf(node as any))
            for (const sib of before.reverse()) {
              if (ts.isJsxElement(sib) && sib.openingElement.tagName.getText() === 'Text') {
                name = sib.children.map((c) => c.getText()).join('').trim()
                break
              }
            }
          }
          const line = sf.getLineAndCharacterOfPosition(open.getStart()).line + 1
          const source = `mobile/${file}:${line}`
          if (here.startsWith('{')) here = ''
          const made = resolve(file, tag, attr(open, 'testID') ?? '', here || heading)
          if (made === 'drop') return
          if (made) {
            for (const m of made) rows.push({ stage, screen, order: ++order, group: m.group ?? heading, label: m.label, unit: m.unit ?? attr(open, 'unit') ?? '', how: m.how ?? CONTROLS[tag], required: '', cell: 'none: not a priced figure', source, isNew: false })
            return
          }
          if (!name || name.startsWith('{')) name = here || heading
          let how = CONTROLS[tag]
          const opts = attr(open, 'options')
          if (opts?.startsWith('{')) {
            const list = choices(file, opts.slice(1, -1))
            if (list.length) how = list[0].includes(': ') ? `chosen; the list depends on where the photo was taken. ${list.join('. ')}` : `chosen: ${list.join(' / ')}`
          }
          if (tag === 'TrafficLight') how = `chosen: ${labelsOf(literal('components/ui/TrafficLight.tsx', 'URGENCY_OPTIONS')).join(' / ')}`
          rows.push({
            stage,
            screen,
            order: ++order,
            group: here && here !== name ? here : heading,
            label: name || `[no words on screen: ${tag}]`,
            unit: attr(open, 'unit') ?? '',
            how,
            required: '',
            cell: 'none: not a priced figure',
            source: `mobile/${file}:${line}`,
            isNew: false,
          })
        }
      }
      // A list of field definitions written as data, e.g. room sizes
      if (ts.isObjectLiteralExpression(node)) {
        const get = (k: string) => {
          const p = node.properties.find((x) => ts.isPropertyAssignment(x) && x.name.getText() === k) as ts.PropertyAssignment | undefined
          return p && ts.isStringLiteral(p.initializer) ? p.initializer.text : undefined
        }
        if (get('key') && get('label')) {
          const line = sf.getLineAndCharacterOfPosition(node.getStart()).line + 1
          rows.push({ stage, screen, order: ++order, group: '', label: get('label')!, unit: get('unit') ?? 'm', how: 'typed, number', required: '', cell: 'feeds worked-out figures (areas and lengths)', source: `mobile/${file}:${line}`, isNew: false })
        }
      }
      ts.forEachChild(node, (c) => visit(c, here))
    }
    let heading = ''
    visit(sf, '')
  }
  const bad = rows.filter((r) => /^\(|\{|^\[no words on screen/.test(r.label))
  if (bad.length) throw new Error(`Labels the script could not turn into words: ${bad.map((r) => `${r.source} ${r.label}`).join('; ')}`)
  fillRequired(rows)
  return rows
}

// ---------------------------------------------------------------------------
// 3. Workbook cells, by changing each input and seeing which priced lines move
// ---------------------------------------------------------------------------
const WORKBOOK_NAME: Record<string, string> = { damp_v48: 'Damp', condensation_v37: 'Condensation', timber_v33: 'Timber', woodworm_v26: 'Woodworm' }

function readCreds() {
  const raw = fs.readFileSync(CREDS_FILE, 'utf8')
  const get = (key: string) => raw.match(new RegExp(`^(?:export\\s+)?${key}=["']?([^"'\\n]+)["']?$`, 'm'))?.[1].trim()
  const url = get('TTDP_SUPABASE_URL')
  const serviceKey = get('TTDP_SUPABASE_SERVICE_ROLE_KEY')
  if (!url || !serviceKey) throw new Error('TTDP Supabase credentials not found')
  return { url, serviceKey }
}

const templateKey: Record<string, string> = {}
for (const t of JSON.parse(fs.readFileSync(path.join(PARITY, 'fixtures', 'costing_line_templates.json'), 'utf8'))) templateKey[t.id] = t.line_key

type Lines = Record<string, string>
async function priced(s: Scenario, config: any, meta: any): Promise<{ lines: Lines; travel: string }> {
  const { results, summary } = await costSurvey(buildWizardData(s), buildRooms(s), config, meta)
  const acc: Record<string, number[]> = {}
  for (const result of Object.values(results) as any[]) {
    for (const line of result.lines) {
      const key = templateKey[line.templateId] ?? line.templateId
      const a = (acc[key] ??= [0, 0, 0])
      a[0] += line.input.inputQuantity
      a[1] += line.result.materialTotal
      a[2] += line.result.labourHours
    }
  }
  const lines: Lines = {}
  for (const [k, a] of Object.entries(acc)) lines[k] = a.map((n) => n.toFixed(4)).join('|')
  return { lines, travel: JSON.stringify(summary.travel) }
}

function containers(s: Scenario, iface: string): Record<string, any>[] {
  const aw: any = (s.wizard.additional_works ??= {})
  if (iface === 'additional') return [aw]
  if (iface === 'piv') return aw.condensation_piv ? [aw.condensation_piv] : []
  return s.wizard.rooms.map((r: any) => r[iface]).filter(Boolean)
}

function bump(value: any, options: string[]): any {
  if (typeof value === 'number') return value === 0 ? 3 : value * 2 + 1
  if (typeof value === 'boolean') return !value
  if (typeof value === 'string') return options.find((o) => o !== value) ?? value
  if (Array.isArray(value)) {
    return value.map((v) => (typeof v === 'number' ? v * 2 + 1 : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, typeof x === 'number' ? x * 2 + 1 : x])) : v))
  }
  return value
}

async function cellsFor(bindings: { iface: string; field: string; options: string[] }[]) {
  const { url, serviceKey } = readCreds()
  const client = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })
  setSupabaseOverride(client as any)
  const config = await loadPricingConfig()
  const meta = await loadSectionMeta(client)
  const out: Record<string, Set<string>> = {}
  const seen: Record<string, boolean> = {}
  const files = fs.readdirSync(path.join(PARITY, 'scenarios')).filter((f) => f.endsWith('.json')).sort()
  for (const file of files) {
    const text = fs.readFileSync(path.join(PARITY, 'scenarios', file), 'utf8')
    const base: Scenario = JSON.parse(text)
    const map = JSON.parse(fs.readFileSync(path.join(PARITY, 'oracle', 'cellmaps', `${base.workbook}.json`), 'utf8'))
    const rowOf: Record<string, number[]> = {}
    for (const l of Object.values(map.lines) as any[]) for (const k of l.line_keys ?? []) (rowOf[k] ??= []).push(l.row)
    const book = WORKBOOK_NAME[base.workbook] ?? base.workbook
    const before = await priced(base, config, meta)
    for (const b of bindings) {
      const id = `${b.iface}.${b.field}`
      const trial: Scenario = JSON.parse(text)
      const homes = containers(trial, b.iface).filter((c) => b.field in c)
      if (!homes.length) continue
      seen[id] = true
      for (const c of homes) c[b.field] = bump(c[b.field], b.options)
      let after
      try {
        after = await priced(trial, config, meta)
      } catch {
        continue
      }
      const set = (out[id] ??= new Set())
      for (const k of new Set([...Object.keys(before.lines), ...Object.keys(after.lines)])) {
        if (before.lines[k] === after.lines[k]) continue
        const rows = rowOf[k]
        if (rows) for (const r of rows) set.add(`${book} F${r}`)
        else set.add(`${book} line ${k} (no cell in the map)`)
      }
      if (before.travel !== after.travel && (b.field === 'distance_from_office' || b.field === 'num_men_travelling')) {
        const t = Object.fromEntries(map.travel_inputs ?? [])
        const cell = map.travel_inputs?.[b.field === 'distance_from_office' ? 'distance_one_way_miles' : 'men_travelling'] ?? t[b.field]
        if (cell) set.add(`${book} ${cell}`)
      }
    }
    console.log(`cells: ${file} done`)
  }
  const text: Record<string, string> = {}
  for (const b of bindings) {
    const id = `${b.iface}.${b.field}`
    const set = out[id]
    text[id] = !seen[id]
      ? 'NOT TESTED: not set in any test job'
      : set && set.size
        ? tidy([...set])
        : 'no priced line moved (description only, or a gate for other figures)'
  }
  return text
}

/** "Damp F21, Damp F22, Timber F30" -> "Damp F21, F22; Timber F30" */
function tidy(cells: string[]): string {
  const by: Record<string, string[]> = {}
  for (const c of cells) {
    const [book, ...rest] = c.split(' ')
    ;(by[book] ??= []).push(rest.join(' '))
  }
  const num = (s: string) => Number(s.replace(/\D/g, '')) || 0
  return Object.entries(by)
    .map(([book, list]) => `${book} ${list.sort((a, b) => num(a) - num(b)).join(', ')}`)
    .join('; ')
}

// ---------------------------------------------------------------------------
// 1. The catalogue
// ---------------------------------------------------------------------------
const ISSUE_NAME: Record<string, string> = { damp: 'Damp', condensation: 'Condensation', timber_decay: 'Timber decay', woodworm: 'Woodworm', property: 'Whole property' }

function howOf(f: WorkField): string {
  if (f.derive?.kind === 'calculated') return `worked out (${f.derive.note})`
  if (f.derive?.kind === 'suggested') return `suggested, surveyor confirms (${f.derive.note})`
  if (f.kind === 'choice') return `chosen: ${(f.options ?? []).map((o) => o.label).join(' / ')}`
  if (f.kind === 'boolean') return 'chosen: Yes / No'
  if (f.kind === 'lengths') return 'typed, one or more lengths'
  if (f.kind === 'joists') return 'typed, rows of size, number and length'
  if (f.kind === 'ducting') return 'typed, rows of part and number'
  if (f.kind === 'count') return 'typed, count'
  return 'typed, number'
}

const requiredOf = (f: WorkField, item: WorkItem) => {
  const parts = [f.required ? 'yes' : item.requireAnyField?.includes(f.field) ? 'one of this work\'s figures' : 'no']
  if (f.showWhen) parts.push(`shown when ${f.showWhen.field} ${f.showWhen.not ? 'is not' : 'is'} ${[f.showWhen.equals].flat().join(' or ')}`)
  return parts.join('; ')
}

async function main() {
  const bindings: { iface: string; field: string; options: string[] }[] = []
  for (const item of CATALOGUE) {
    if (item.onField) bindings.push({ iface: item.iface, field: item.onField, options: [] })
    for (const f of item.fields) bindings.push({ iface: f.iface ?? item.iface, field: f.field, options: (f.options ?? []).map((o) => o.value) })
  }
  for (const [issue, fields] of Object.entries(FINDINGS)) for (const f of fields) bindings.push({ iface: issue, field: f.field, options: (f.options ?? []).map((o) => o.value) })
  const cells = await cellsFor(bindings)

  const rows: Row[] = screenRows()
  for (const issue of ['damp', 'condensation', 'timber_decay', 'woodworm'] as const) {
    let order = 0
    for (const f of FINDINGS[issue]) {
      rows.push({
        stage: 'Room', screen: `M05 Room: ${ISSUE_NAME[issue]} findings`, order: ++order, group: 'Findings', label: f.label, unit: f.unit ?? '',
        how: f.kind === 'number' ? 'typed, number' : f.field === 'urgency' ? `chosen: ${labelsOf(literal('components/ui/TrafficLight.tsx', 'URGENCY_OPTIONS')).join(' / ')}` : `chosen${f.kind === 'multi' ? ' (several)' : ''}: ${(f.options ?? []).map((o) => o.label).join(' / ') || 'Yes / No'}`,
        required: [f.required ? 'yes' : 'no', f.showWhen ? `shown when ${f.showWhen.field} ${f.showWhen.not ? 'is not' : 'is'} ${[f.showWhen.equals].flat().join(' or ')}` : ''].filter(Boolean).join('; '),
        cell: cells[`${issue}.${f.field}`], source: `catalogue finding ${issue}.${f.field}`, isNew: false,
      })
    }
  }
  for (const issue of ['damp', 'condensation', 'timber_decay', 'woodworm', 'property'] as const) {
    let order = 0
    const property = issue === 'property'
    const stage = property ? '4 Whole property' : 'Room'
    const screen = property ? 'M04d Whole property' : `M06 Works: ${ISSUE_NAME[issue]}`
    for (const item of CATALOGUE.filter((i) => i.issue === issue)) {
      const only = item.pricedForIssues ? `; offered on ${item.pricedForIssues.map((i) => ISSUE_NAME[i]).join(', ')} jobs` : ''
      rows.push({
        stage, screen, order: ++order, group: item.label, label: `${item.label} (the switch)`, unit: '',
        how: item.companionOf ? 'no switch: on with the work it goes with' : 'switch',
        required: `no${only}`,
        cell: item.onField ? cells[`${item.iface}.${item.onField}`] : 'priced from the figures below', source: `catalogue ${item.id}`, isNew: false,
      })
      if (item.scope === 'walls' && !item.companionOf) {
        rows.push({ stage, screen, order: ++order, group: item.label, label: 'Which walls?', unit: '', how: 'chosen from the room\'s walls', required: 'yes', cell: 'feeds the worked-out figures below', source: `catalogue ${item.id} (scope walls)`, isNew: false })
      }
      for (const f of item.fields) {
        rows.push({
          stage, screen, order: ++order, group: item.label, label: f.label, unit: f.unit ?? '', how: howOf(f), required: requiredOf(f, item),
          cell: cells[`${f.iface ?? item.iface}.${f.field}`], source: `catalogue ${item.id}.${f.field}`, isNew: false,
        })
      }
    }
  }
  const web = webRows()
  rows.push(...web.rows)
  const inputCount = rows.length
  const actions = actionRows(APP_FILES, APP_NOT_READ)
  rows.push(...actions.rows)
  NEW_FROM_DECISIONS.forEach((r, i) => rows.push({ ...r, order: i + 1, isNew: true }))

  // `feeds` is the name BLUEPRINT_STANDARD v1.5 gives the workbook-cell column
  fs.writeFileSync(OUT_JSON, JSON.stringify({ generated: new Date().toISOString().slice(0, 10), rows: rows.map((r) => ({ ...r, feeds: r.cell })) }, null, 1))

  const esc = (s: string) => String(s ?? '').replace(/\|/g, '\\|')
  const screens = [...new Set(rows.map((r) => r.screen))]
  let md = `${START}\n## Capture register\n\nGenerated by \`survey-system/scripts/blueprint/capture-register.ts\` on ${new Date().toISOString().slice(0, 10)}. Do not edit by hand: run the script. ${rows.length} rows, ${rows.filter((r) => r.isNew).length} marked NEW: ${rows.length - web.rows.length - NEW_FROM_DECISIONS.length} from the surveyor app, ${web.rows.length} from the web (office, admin, sign-in, customer), ${NEW_FROM_DECISIONS.length} decided and not built.\n\n`
  md += `How to read "Workbook cell": the script changed that one input in the full-coverage test jobs and lists the quantity cells (column F of the COSTING sheet) of every priced line that moved. "NOT TESTED" means no full-coverage job sets that input, so the script could not prove a cell.\n`
  const WEB_STAGES = new Set(['Office', 'Admin', 'Sign-in', 'Customer'])
  md += `\nHow to read the web screens (IDs starting W, O and H): the script reads every form control in ${web.coverage.read} web files. A screen ID is the target screen the input belongs to; "Where it is today" says which page holds it now. "Field in the code" is what the control is bound to and how that file saves; it is NOT PROVED input by input. Labels in [square brackets] are controls with no label of their own. "Required" is only the mark on the control: checks made when saving are not read.\n`
  md += `\nNot read, each for a stated reason: ${Object.entries(WEB_NOT_CAPTURE).map(([f, why]) => `\`${f}\` (${why})`).join('; ')}.\n`
  md += `\nFiles the scan lists that hold no form control of their own, and the file read in their place: ${Object.entries(WEB_PLACES).map(([f, w]) => `\`survey-system/src/${f}\` (${w.screen}) places ${w.places.map((x) => `\`${x}\``).join(' and ')}`).join('; ')}.\n`
  md += `\nControls read and left out (${web.dropped.length}): ${web.dropped.map((d) => d.replace('survey-system/src/', '')).join('; ')}.\n`
  md += `\nActions (rows whose "How it is entered" starts with "pressed"): the script reads every press in ${actions.filesRead} files of the web platform and the app and sorts each one. ${actions.rows.length} rows are presses that change a record, send something, make a choice or give the person something to keep (a download, a copied link, a print: ${actions.gives} of them). The last column but one says in plain words what the press changes; those words are kept in \`scripts/blueprint/action-means.json\`, one entry per press, each written after the press was followed through the code, and each tied to a piece of the source file so the script stops if the code has moved. ${actions.rows.filter((r) => r.cell.startsWith('NOT PROVED')).length} say NOT PROVED with what would prove it. ${actions.doors.length} presses only go to another screen: those are doors and are in SCREENS.md, not here. ${actions.views} only show, hide, open, close, sort or page something and are not rows. ${actions.named} more are drawn once for each item of a list and carry that item's name: the item is an input row already (a work's switch, a defect tile, a wall). A press that first asks "are you sure?" is one row, on the button the person pressed, and says what happens once the person confirms.\n`
  md += `\nFiles that handle a press and are not read, each for a stated reason: ${Object.entries({ ...ACTION_NOT_READ, ...Object.fromEntries(Object.entries(APP_NOT_READ).map(([f, why]) => [`app:${f}`, why])) }).map(([f, why]) => `\`${f.replace('web:', 'survey-system/src/').replace('app:', 'mobile/')}\` (${why})`).join('; ')}.\n`
  md += `\nWhat the script still cannot see: dragging a job card to another column on the board, dragging a booking on the calendar, and the customer's signature drawn on the quote. Each is one thing a person does today with no press behind it.\n`
  for (const screen of screens) {
    const list = rows.filter((r) => r.screen === screen)
    const isWeb = WEB_STAGES.has(list[0].stage)
    md += isWeb
      ? `\n### ${screen}\n\n| Part | Order | Where it is today | Label the person sees | Unit | How it is entered | Required | Field in the code, and how the page saves | Read from |\n|---|---|---|---|---|---|---|---|---|\n`
      : `\n### ${screen}\n\n| Stage | Order | Work or group | Label the surveyor sees | Unit | How it is entered | Required | Workbook cell | Read from |\n|---|---|---|---|---|---|---|---|---|\n`
    for (const r of list) md += `| ${esc(r.stage)} | ${r.order} | ${esc(r.group)} | ${r.isNew ? '**NEW** ' : ''}${esc(r.label)} | ${esc(r.unit)} | ${esc(r.how)} | ${esc(r.required)} | ${esc(r.cell)} | ${esc(r.source)} |\n`
  }
  md += `${END}\n`
  const data = fs.readFileSync(DATA_MD, 'utf8')
  const next = data.includes(START) ? data.slice(0, data.indexOf(START)) + md + data.slice(data.indexOf(END) + END.length + 1) : `${data.trimEnd()}\n\n${md}`
  fs.writeFileSync(DATA_MD, next)
  console.log(`web: ${web.rows.length} rows from ${web.coverage.read} files; ${web.coverage.skipped} files skipped with a reason; ${web.dropped.length} controls left out with a reason`)
  console.log(`actions: ${actions.rows.length} rows from ${actions.filesRead} files; ${actions.doors.length} doors; ${actions.views} view-only; ${actions.named} named from data; inputs ${inputCount}`)
  console.log(`rows ${rows.length}; new ${rows.filter((r) => r.isNew).length}; not tested ${rows.filter((r) => r.cell?.startsWith('NOT TESTED')).length}`)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
