/**
 * Capture register, web side: every input the office web platform, the admin
 * pages and the customer pages take, read from the code.
 *
 * Called by capture-register.ts; on its own it prints what it reads:
 *
 *   cd survey-system && npx tsx scripts/blueprint/web-register.ts
 *
 * Read-only. It parses the .tsx files under src/ and never runs them.
 *
 * It stops with an error when:
 *  - a file under src/ holds an input control and is in neither WEB_FILES nor
 *    WEB_NOT_CAPTURE (so a partial register cannot pass as a whole one);
 *  - the scan (docs/blueprint/inventory.json) lists a web file as an input site
 *    that this script does not know;
 *  - a control's words cannot be read (no label, no placeholder, nothing);
 *  - a file or a marker named below no longer exists.
 *
 * What it cannot see: a choice made by pressing one of several plain buttons,
 * dragging a card, or clicking a calendar slot. Those are not form controls in
 * the code. BUTTON_CHOICES lists the ones found by hand, each with its file.
 */
import * as fs from 'fs'
import * as path from 'path'
import ts from 'typescript'
import { INSTALLER_INFO_CATEGORIES } from '../../src/types/installer-info.types'
import { CONFIG_FIELDS } from '../../src/lib/price-book'

const REPO = path.resolve(__dirname, '../../..')
const SRC = path.join(REPO, 'survey-system/src')

export interface WebRow {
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
// Which screen each file's controls belong to. `screen` is a row of SCREENS.md:
// the target screen that takes the input, or for a page that goes, the row its
// job moves to (the "today" note says what it is now). `split` cuts one file
// into several screens: each marker is a piece of text in the file, and the
// controls after it (up to the next marker) belong to that screen.
// ---------------------------------------------------------------------------
type Split = { marker: string; screen: string; today?: string }
type WebFile = { stage: string; screen: string; today?: string; split?: Split[] }

export const WEB_FILES: Record<string, WebFile> = {
  // Office web platform
  'components/EnquiryDrawer.tsx': {
    stage: 'Office', screen: 'W04 Job page', today: 'Job drawer',
    split: [
      { marker: 'function InlineField(', screen: 'drop', today: 'the edit-in-place controls themselves; each use of them is read further down' },
      { marker: 'export default function EnquiryDrawer(', screen: 'W04 Job page', today: 'Job drawer' },
      { marker: 'Create Mode ─', screen: 'O02 New job', today: 'Job drawer: New job' },
      { marker: 'View/Edit Mode ─', screen: 'W04 Job page', today: 'Job drawer' },
      { marker: '{/* AWAITING PAYMENT — Confirm Payment */}', screen: 'O06 Mark paid', today: 'Job drawer: confirm the survey fee' },
      { marker: '{/* BOOKED — Survey Scheduled */}', screen: 'W04 Job page', today: 'Job drawer' },
      { marker: 'Convert & Book Flow ─', screen: 'O03 Book survey', today: 'Job drawer: Convert & Book' },
      { marker: '{/* Customer Information */}', screen: 'O18 Edit job details', today: 'Job drawer, Info tab, edited in place' },
      { marker: '{/* Job details */}', screen: 'W04 Job page', today: 'Job drawer, Info tab' },
      { marker: '{/* ────── Activity Tab', screen: 'W04 Job page', today: 'Job drawer, Timeline tab' },
      { marker: '{/* Survey Fee Payment */}', screen: 'O06 Mark paid', today: 'Job drawer, Records tab: survey fee' },
      { marker: '{/* Quotation Card */}', screen: 'W04 Job page', today: 'Job drawer, Records tab' },
      { marker: '{/* Deposit payment */}', screen: 'O06 Mark paid', today: 'Job drawer, Records tab: first payment' },
      { marker: '{/* Won workflow', screen: 'W04 Job page', today: 'Job drawer, Records tab' },
    ],
  },
  'app/enquiries/page.tsx': {
    stage: 'Office', screen: 'W03 Pipeline', today: 'Pipeline board',
    split: [
      { marker: 'function OnHoldModal(', screen: 'O07 On hold or lost', today: 'Pipeline board: on hold' },
      { marker: 'function LostModal(', screen: 'O07 On hold or lost', today: 'Pipeline board: lost' },
      { marker: 'function MoveConfirmModal(', screen: 'W03 Pipeline', today: 'Pipeline board' },
    ],
  },
  'app/calendar/page.tsx': {
    stage: 'Office', screen: 'W15 Calendar', today: 'Calendar',
    split: [{ marker: 'function BookingDetailModal(', screen: 'O04 Booking', today: 'Calendar: the booking window' }],
  },
  'components/calendar/SlotPicker.tsx': { stage: 'Office', screen: 'O03 Book survey', today: 'Time-slot picker (booking)' },
  'components/layout.tsx': { stage: 'Office', screen: 'O05 Job search', today: 'Top bar' },
  'app/survey/[projectId]/handover/page.tsx': { stage: 'Office', screen: 'W12 Handover pack', today: 'Handover pack' },
  'components/today/MarkPaidDialog.tsx': { stage: 'Office', screen: 'O06 Mark paid', today: 'Mark paid' },
  'components/CfReferencePrompt.tsx': { stage: 'Office', screen: 'O08 Contractor Foreman reference', today: 'Contractor Foreman reference prompt' },
  'components/search/SearchPanel.tsx': { stage: 'Office', screen: 'O05 Job search', today: 'Job search' },
  'components/review/PriceDrivers.tsx': { stage: 'Office', screen: 'W05 Review and send', today: 'Review and send: price drivers' },
  'app/survey/[projectId]/costing/page.tsx': { stage: 'Office', screen: 'W09 Costing', today: 'Costing' },
  'app/survey/[projectId]/report/page.tsx': { stage: 'Office', screen: 'W11 Report editor', today: 'Report editor' },
  'app/survey/[projectId]/quotation/[quotationId]/page.tsx': { stage: 'Office', screen: 'W05 Review and send', today: 'Quotation page (goes, D8)' },
  'app/survey/[projectId]/operations/page.tsx': { stage: 'Office', screen: 'W14 Operations', today: 'Operations' },
  'app/survey/[projectId]/installer-info/page.tsx': { stage: 'Office', screen: 'W14 Operations', today: 'Installer info page (its notes move into Operations, D18)', split: [
      { marker: 'function FieldRenderer(', screen: 'drop', today: 'draws each question from the list in types/installer-info.types.ts, which is read instead' },
      { marker: 'function CategorySection(', screen: 'W14 Operations', today: 'Installer info page (its notes move into Operations, D18)' },
    ] },
  'components/installer-info/InstallerPhotoUpload.tsx': { stage: 'Office', screen: 'W14 Operations', today: 'Installer info page: photos (D18)' },
  'app/surveys/[surveyId]/page.tsx': { stage: 'Office', screen: 'W04 Job page', today: 'Survey hub (goes, D8)' },
  'app/surveys/page.tsx': { stage: 'Office', screen: 'H01 My surveys', today: 'Surveys list' },
  // Admin pages
  'app/admin/rates/page.tsx': { stage: 'Admin', screen: 'W18 Price book', today: 'All rates (goes into the Price book, D8)' },
  'app/admin/materials/page.tsx': { stage: 'Admin', screen: 'W18 Price book', today: 'All materials (goes into the Price book, D8)' },
  'app/admin/costing/page.tsx': { stage: 'Admin', screen: 'W18 Price book', today: 'Costing templates (goes into the Price book, D8)' },
  'components/prices/PriceBookView.tsx': { stage: 'Admin', screen: 'W18 Price book', today: 'Price book' },
  'components/prices/MaterialList.tsx': { stage: 'Admin', screen: 'W18 Price book', today: 'Price book: materials' },
  'app/admin/team/page.tsx': { stage: 'Admin', screen: 'W22 Team', today: 'Team' },
  'app/admin/availability/page.tsx': { stage: 'Admin', screen: 'W23 Availability', today: 'Availability' },
  'app/settings/company/page.tsx': { stage: 'Admin', screen: 'W27 Company', today: 'Company settings' },
  'components/settings/CompanyLocationsSection.tsx': { stage: 'Admin', screen: 'W27 Company', today: 'Company settings: addresses' },
  'app/settings/notifications/page.tsx': { stage: 'Admin', screen: 'W28 Email and notifications', today: 'Email and notifications' },
  // Sign-in
  'app/login/page.tsx': { stage: 'Sign-in', screen: 'W34 Sign in', today: 'Sign in' },
  'app/forgot-password/page.tsx': { stage: 'Sign-in', screen: 'W35 Forgot password', today: 'Forgot password' },
  'app/update-password/page.tsx': { stage: 'Sign-in', screen: 'W36 Set password', today: 'Set password' },
  'app/change-password/page.tsx': { stage: 'Sign-in', screen: 'W36 Set password', today: 'Change password, forced (goes)' },
  // Customer
  'app/q/[token]/client.tsx': { stage: 'Customer', screen: 'O14 Accept or decline', today: 'Customer quote page' },
}

// Files that hold a control and are deliberately not read, each with its reason.
// Files the scan lists because they place one of the project's own controls and
// hold no form control themselves. Each names the file that is read instead;
// that file must be in WEB_FILES or WEB_NOT_CAPTURE, or the script stops.
export const WEB_PLACES: Record<string, { places: string[]; screen: string }> = {
  'app/admin/prices/page.tsx': { places: ['components/prices/PriceBookView.tsx'], screen: 'W18 Price book' },
  'components/prices/PriceBook.tsx': { places: ['components/prices/PriceBookView.tsx'], screen: 'W18 Price book' },
  'app/jobs/[id]/page.tsx': { places: ['components/today/MarkPaidDialog.tsx', 'components/ui/confirm-dialog.tsx'], screen: 'W04 Job page' },
  'components/job/JobScreen.tsx': { places: ['components/today/MarkPaidDialog.tsx', 'components/ui/confirm-dialog.tsx'], screen: 'W04 Job page' },
  'components/review/ReviewScreen.tsx': { places: ['components/review/PriceDrivers.tsx', 'components/ui/confirm-dialog.tsx'], screen: 'W05 Review and send' },
  'components/today/TodayHome.tsx': { places: ['components/today/MarkPaidDialog.tsx', 'components/ui/confirm-dialog.tsx'], screen: 'W01 Today' },
  'components/today/OlderSection.tsx': { places: ['components/ui/confirm-dialog.tsx'], screen: 'W01 Today' },
  'components/ui/use-confirm.tsx': { places: ['components/ui/confirm-dialog.tsx'], screen: 'every screen that asks "are you sure?"' },
}

export const WEB_NOT_CAPTURE: Record<string, string> = {
  'components/ui/input.tsx': 'the control itself',
  'components/calendar/SurveyorSelect.tsx': 'the control itself: the surveyor list; each use of it is read',
  'components/ui/confirm-dialog.tsx': 'the control itself: the type-a-word box of a confirmation; its callers are read',
  'components/admin/NumberField.tsx': 'the control itself',
  'components/prices/PriceInput.tsx': 'the control itself',
  'app/materials/page.tsx': 'search and filter on a read-only list that goes',
  'components/wizard/AdditionalWorksStep.tsx': 'web wizard: goes (D2, D13); the app captures the same survey',
  'components/wizard/CondensationFields.tsx': 'web wizard: goes (D2, D13)',
  'components/wizard/DampFields.tsx': 'web wizard: goes (D2, D13)',
  'components/wizard/ExternalInspectionStep.tsx': 'web wizard: goes (D2, D13)',
  'components/wizard/PhotoCapture.tsx': 'web wizard: goes (D2, D13)',
  'components/wizard/ReviewStep.tsx': 'web wizard: goes (D2, D13)',
  'components/wizard/RoomInspectionStep.tsx': 'web wizard: goes (D2, D13)',
  'components/wizard/SiteDetailsStep.tsx': 'web wizard: goes (D2, D13)',
  'components/wizard/TimberFields.tsx': 'web wizard: goes (D2, D13)',
  'components/wizard/WoodwormFields.tsx': 'web wizard: goes (D2, D13)',
}

// Native controls, the shared ones, and the project's own. A tag here that
// appears in a file makes that file an input site for the guard.
const CONTROLS: Record<string, string> = {
  input: 'typed',
  select: 'chosen',
  textarea: 'typed, free text',
  Input: 'typed',
  Select: 'chosen',
  Textarea: 'typed, free text',
  NumberField: 'typed, number',
  PriceInput: 'typed, price',
  InlineField: 'typed, edited in place',
  InlineTextareaField: 'typed, free text, edited in place',
  InlineSelectField: 'chosen, edited in place',
  InlineDateField: 'chosen, date, edited in place',
  SectionDefaultAdjInput: 'typed, number',
  ToggleSwitch: 'switch',
  SearchField: 'typed, search',
  SlotPicker: 'chosen, a free time slot',
  SurveyorSelect: 'chosen, a surveyor',
  SketchUpload: 'file',
  InstallerPhotoUpload: 'photo',
  AddToCFCheckbox: 'tick box',
  SignaturePad: 'drawn, signature',
  SignatureCanvas: 'drawn, signature',
}
// The scan's own list (blueprint-scan.py RE_INPUT), so the guard is never narrower than the scan.
const SCAN_TAGS = ['input', 'select', 'textarea', 'TextInput', 'Switch', 'Checkbox', 'RadioGroup', 'Picker', 'Slider', 'DatePicker', 'DateTimePicker', 'Select', 'Textarea', 'Input', 'TextField', 'Toggle', 'Combobox']
const GUARD = new RegExp(`<(${[...new Set([...Object.keys(CONTROLS), ...SCAN_TAGS])].join('|')})\\b`)

const INPUT_TYPE: Record<string, string> = {
  text: 'typed, text', email: 'typed, email', tel: 'typed, phone', password: 'typed, password', number: 'typed, number',
  date: 'chosen, date', time: 'chosen, time', 'datetime-local': 'chosen, date and time', checkbox: 'tick box', radio: 'chosen, one of',
  file: 'file', range: 'slider', search: 'typed, search', url: 'typed, web address', color: 'chosen, colour', hidden: '',
}

// ---------------------------------------------------------------------------
function walk(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : e.name.endsWith('.tsx') ? [path.join(dir, e.name)] : []))
}

export function checkWebCoverage() {
  const known = new Set([...Object.keys(WEB_FILES), ...Object.keys(WEB_NOT_CAPTURE)])
  const holding = walk(SRC).filter((f) => GUARD.test(fs.readFileSync(f, 'utf8'))).map((f) => path.relative(SRC, f))
  const missed = holding.filter((f) => !known.has(f))
  if (missed.length) throw new Error(`Web files with inputs the register does not read: ${missed.join(', ')}`)
  const stale = [...known].filter((f) => !fs.existsSync(path.join(SRC, f)))
  if (stale.length) throw new Error(`The register names web files that no longer exist: ${stale.join(', ')}`)
  const idle = [...known].filter((f) => !holding.includes(f))
  if (idle.length) throw new Error(`The register names web files that hold no input control: ${idle.join(', ')}`)
  // The scan's list must be covered too
  const inv = path.join(REPO, 'docs/blueprint/inventory.json')
  if (!fs.existsSync(inv)) throw new Error('docs/blueprint/inventory.json is missing: run blueprint-scan.py --write first')
  const sites: string[] = JSON.parse(fs.readFileSync(inv, 'utf8')).items.filter((i: any) => i.kind === 'input-site').map((i: any) => i.path)
  const PREFIX = 'survey-system/src/'
  for (const [f, w] of Object.entries(WEB_PLACES)) {
    if (!fs.existsSync(path.join(SRC, f))) throw new Error(`WEB_PLACES names a file that no longer exists: ${f}`)
    const lost = w.places.filter((x) => !known.has(x))
    if (lost.length) throw new Error(`${f} places ${lost.join(', ')}, which the register does not read`)
    const text = fs.readFileSync(path.join(SRC, f), 'utf8')
    if (GUARD.test(text)) throw new Error(`${f} now holds a form control of its own: map it in WEB_FILES`)
  }
  const unread = sites.filter((p) => p.startsWith(PREFIX) && !known.has(p.slice(PREFIX.length)) && !WEB_PLACES[p.slice(PREFIX.length)])
  if (unread.length) throw new Error(`The scan lists web input sites the register does not read: ${unread.join(', ')}`)
  return { read: Object.keys(WEB_FILES).length, skipped: Object.keys(WEB_NOT_CAPTURE).length, scanSites: sites.filter((p) => p.startsWith(PREFIX)).length }
}

// ---------------------------------------------------------------------------
type El = ts.JsxElement | ts.JsxSelfClosingElement
const opening = (n: ts.Node): ts.JsxOpeningLikeElement | undefined => (ts.isJsxElement(n) ? n.openingElement : ts.isJsxSelfClosingElement(n) ? n : undefined)
const tagOf = (n: ts.Node) => opening(n)?.tagName.getText() ?? ''

function attrNode(el: ts.JsxOpeningLikeElement, name: string): ts.JsxAttribute | undefined {
  return el.attributes.properties.find((a): a is ts.JsxAttribute => ts.isJsxAttribute(a) && a.name.getText() === name)
}
/** A prop as words: a plain string, or `{code}` when it is worked out. undefined when absent. */
function attr(el: ts.JsxOpeningLikeElement, name: string): string | undefined {
  const a = attrNode(el, name)
  if (!a) return undefined
  if (!a.initializer) return 'true'
  if (ts.isStringLiteral(a.initializer)) return a.initializer.text
  if (ts.isJsxExpression(a.initializer) && a.initializer.expression) {
    const e = a.initializer.expression
    if (ts.isStringLiteral(e) || ts.isNoSubstitutionTemplateLiteral(e)) return e.text
    if (WORD_PROPS.has(name)) {
      const w = wordsOfExpr(e)
      if (w) return w
    }
    return `{${e.getText().replace(/\s+/g, ' ')}}`
  }
  return undefined
}
const WORD_PROPS = new Set(['label', 'aria-label', 'ariaLabel', 'placeholder', 'title'])
const plain = (s: string | undefined) => (s && !s.startsWith('{') ? s : undefined)

/** The words inside an element, skipping anything that is itself a control. */
function textOf(n: ts.Node): string {
  let out = ''
  const visit = (c: ts.Node) => {
    if (ts.isJsxAttributes(c)) return // class names and handlers are not words
    if (ts.isJsxText(c)) out += ` ${c.getText()}`
    else if (ts.isJsxExpression(c)) {
      if (c.expression) out += ` ${wordsOfExpr(c.expression)}`
    } else if (opening(c) && CONTROLS[tagOf(c)]) return
    else if (opening(c) && /^[A-Z]/.test(tagOf(c)) && ts.isJsxSelfClosingElement(c)) return // an icon
    else ts.forEachChild(c, visit)
  }
  ts.forEachChild(n, visit)
  return clean(out)
}
/** Words written in code: a string, "A / B" for a two-way choice, and DYN where the words are worked out. */
const DYN = '\u2026'
function wordsOfExpr(e: ts.Expression): string {
  if (ts.isStringLiteral(e) || ts.isNoSubstitutionTemplateLiteral(e)) return e.text
  if (ts.isParenthesizedExpression(e)) return wordsOfExpr(e.expression)
  if (ts.isConditionalExpression(e)) {
    const arms = [wordsOfExpr(e.whenTrue), wordsOfExpr(e.whenFalse)].filter((x) => x && x !== DYN)
    return arms.length ? arms.join(' / ') : ''
  }
  if (ts.isTemplateExpression(e)) return e.head.text + e.templateSpans.map((sp) => (wordsOfExpr(sp.expression) || DYN) + sp.literal.text).join('')
  if (ts.isIdentifier(e) || ts.isPropertyAccessExpression(e)) return DYN
  return ''
}
const isWords = (s: string | undefined): s is string => !!s && s.replace(new RegExp(`[${DYN}\\W]`, 'g'), '').length >= 2
const clean = (s: string) => s.replace(/\\u([0-9a-fA-F]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16))).replace(/\s+([,.])/g, '$1').replace(/&apos;/g, "'").replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').replace(/\s*\*\s*$/, '').replace(/:$/, '').trim()
const LABEL_TAGS = new Set(['label', 'Label', 'legend'])
const HEADING_TAGS = new Set(['h1', 'h2', 'h3', 'h4', 'h5', 'legend', 'SectionHeading', 'CardTitle'])

// ---------------------------------------------------------------------------
// Controls that show no words of their own, or are drawn by another file that
// is read instead. Key: "<file>|<the control's tag, or a piece of what it is
// bound to>". `check` is a piece of text that must still be in the file, so a
// row cannot outlive the code it describes.
// ---------------------------------------------------------------------------
type NoWords = { label?: string; drop?: string; check: string }
const NO_WORDS: Record<string, NoWords> = {
  'components/EnquiryDrawer.tsx|SlotPicker': { label: '[calendar of the chosen surveyor\'s free time slots]', check: '<SlotPicker' },
  'app/calendar/page.tsx|SlotPicker': { label: '[calendar of the surveyor\'s free time slots, to move the booking]', check: '<SlotPicker' },
  'app/surveys/[surveyId]/page.tsx|SlotPicker': { label: '[calendar of the surveyor\'s free time slots]', check: '<SlotPicker' },
  'app/enquiries/page.tsx|enquiry.follow_up_date': { label: '[follow-up date, opened from the clock button on a job card]', check: 'CalendarClock' },
  'components/layout.tsx|SearchField': { label: '[search box in the side bar; opens Job search]', check: 'setSearchOpen(true)' },
  'app/survey/[projectId]/handover/page.tsx|AddToCFCheckbox': { label: 'Added to Contractor Foreman', check: 'Added to Contractor Foreman' },
  'app/survey/[projectId]/report/page.tsx|SketchUpload': { drop: 'drawn by SketchUpload in the same file; its file chooser is read there', check: 'function SketchUpload(' },
  'app/survey/[projectId]/report/page.tsx|handleFileSelect': { label: '[sketch plan file, chosen from the dashed upload box]', check: 'Sketch plan generated from the survey' },
  'app/survey/[projectId]/installer-info/page.tsx|InstallerPhotoUpload': { drop: 'drawn by InstallerPhotoUpload.tsx, which is read', check: '<InstallerPhotoUpload' },
  'components/installer-info/InstallerPhotoUpload.tsx|handleFileSelected': { label: '[photo, taken or chosen, under each group of questions]', check: 'capture="environment"' },
  'app/admin/costing/page.tsx|SectionDefaultAdjInput': { drop: 'drawn by SectionDefaultAdjInput in the same file; its box is read there', check: 'function SectionDefaultAdjInput(' },
  'app/settings/company/page.tsx|handleLogoUpload': { label: '[company logo file]', check: 'PNG, JPG, SVG, or WebP' },
}
// Controls whose label is filled from a list in another file: one row per item of that list.
const FROM_LIST: Record<string, { check: string; items: () => { label: string; how?: string; unit?: string; group?: string }[] }> = {
  'app/admin/costing/page.tsx|formula_params': {
    check: 'const EDITABLE_PARAMS',
    items: () => {
      // The figures of a priced line's formula, by kind of formula, as written in EDITABLE_PARAMS
      const text = fs.readFileSync(path.join(SRC, 'app/admin/costing/page.tsx'), 'utf8')
      const block = text.slice(text.indexOf('const EDITABLE_PARAMS'), text.indexOf('const PARAM_LABELS'))
      const out: { label: string; group: string }[] = []
      let formula = ''
      for (const line of block.split('\n')) {
        const f = /^\s{2}(\w+):\s*\[/.exec(line)
        if (f) formula = f[1]
        for (const m of line.matchAll(/label:\s*'([^']+)'/g)) out.push({ label: clean(m[1]), group: `Costing templates (goes into the Price book, D8): figures of a "${formula.replace(/_/g, ' ')}" line` })
      }
      if (!out.length) throw new Error('No labels read from EDITABLE_PARAMS in app/admin/costing/page.tsx')
      return out
    },
  },
  'components/prices/PriceBookView.tsx|PriceInput': {
    check: 'CONFIG_FIELDS',
    items: () => CONFIG_FIELDS.map((f) => ({ label: f.label, how: `typed, ${f.kind === 'money' ? 'price' : 'percent'} (${f.min} to ${f.max})`, unit: f.kind === 'money' ? '£' : '%' })),
  },
}

function labelFor(node: El, sf: ts.SourceFile): { label: string; from: string; required?: boolean } | undefined {
  const el = opening(node)!
  for (const p of ['label', 'aria-label', 'ariaLabel']) {
    const v = plain(attr(el, p))
    if (isWords(v)) return { label: clean(v), from: p }
  }
  // Inside a <label>, or inside a wrapper that is given the label (for example <Field label="...">)
  for (let a: ts.Node = node.parent; a && !ts.isSourceFile(a) && !ts.isFunctionLike(a); a = a.parent) {
    if (LABEL_TAGS.has(tagOf(a))) {
      const t = textOf(a)
      if (isWords(t)) return { label: t, from: 'label around it' }
    }
    const o = opening(a)
    if (o && /^[A-Z]/.test(tagOf(a)) && !CONTROLS[tagOf(a)]) {
      const v = plain(attr(o, 'label'))
      if (isWords(v)) return { label: clean(v), from: `label of <${tagOf(a)}>`, required: attr(o, 'required') === 'true' }
    }
  }
  // A <label> just before it, at the same level or up to three levels out
  let cur: ts.Node = node
  for (let depth = 0; depth < 4 && cur.parent; depth++) {
    const parent = cur.parent
    if (ts.isJsxElement(parent) || ts.isJsxFragment(parent)) {
      const kids = parent.children
      const at = kids.indexOf(cur as any)
      let blocked = false
      for (let i = at - 1; i >= 0 && !blocked; i--) {
        const k = kids[i]
        if (LABEL_TAGS.has(tagOf(k))) {
          const t = textOf(k)
          if (isWords(t)) return { label: t, from: 'label before it' }
        }
        if (opening(k) && containsControl(k)) blocked = true // another control sits between: its label is not ours
      }
      if (blocked) break
    } else if (ts.isFunctionLike(parent)) break
    cur = parent
  }
  // In a table: the heading of its column
  for (let a: ts.Node = node.parent; a && !ts.isSourceFile(a) && !ts.isFunctionLike(a); a = a.parent) {
    if (tagOf(a) !== 'td' || !a.parent || !(ts.isJsxElement(a.parent) || ts.isJsxFragment(a.parent))) continue
    const col = a.parent.children.filter((k) => tagOf(k) === 'td').indexOf(a as any)
    const heads: string[] = []
    const around = (n: ts.Node) => {
      if (tagOf(n) === 'th') heads.push(textOf(n))
      else ts.forEachChild(n, around)
    }
    let table: ts.Node | undefined
    for (let t: ts.Node = node.parent; t && !ts.isSourceFile(t); t = t.parent) if (tagOf(t) === 'table') table = table ?? t
    const file = node.getSourceFile()
    if (table) around(table)
    else {
      // The row is drawn by another function of this file: use the only table that has this many columns
      const tables: string[][] = []
      const scan = (n: ts.Node) => {
        if (tagOf(n) === 'table') {
          heads.length = 0
          around(n)
          tables.push([...heads])
        } else ts.forEachChild(n, scan)
      }
      scan(file)
      heads.length = 0
      const fits = tables.filter((h) => h.length > col && h.length >= a.parent.children.filter((k) => tagOf(k) === 'td').length)
      if (fits.length === 1) heads.push(...fits[0])
    }
    if (isWords(heads[col])) return { label: heads[col], from: 'column heading' }
  }
  for (const p of ['placeholder', 'title']) {
    const v = plain(attr(el, p))
    if (isWords(v)) return { label: `[no label; the empty box reads "${clean(v)}"]`, from: p }
  }
  return undefined
}

/** The list a control is repeated over, when it sits inside `list.map(...)` and the list is written out. */
function repeatedOver(node: ts.Node, sf: ts.SourceFile): string[] | undefined {
  for (let a: ts.Node = node.parent; a && !ts.isSourceFile(a); a = a.parent) {
    if (ts.isCallExpression(a) && ts.isPropertyAccessExpression(a.expression) && a.expression.name.getText() === 'map') {
      const src = a.expression.expression
      const words = literalWords(src, sf) ?? (/\b([A-Z][A-Z0-9_]{2,})\b/.exec(src.getText()) ? listWords(sf, /\b([A-Z][A-Z0-9_]{2,})\b/.exec(src.getText())![1]) : undefined)
      if (words) return words
    }
  }
  return undefined
}
function containsControl(n: ts.Node): boolean {
  let hit = false
  const visit = (c: ts.Node) => {
    if (hit) return
    if (opening(c) && CONTROLS[tagOf(c)]) hit = true
    else ts.forEachChild(c, visit)
  }
  visit(n)
  return hit
}

/** The nearest heading above a control: the section it sits in. */
function headingFor(node: ts.Node): string {
  let cur: ts.Node = node
  while (cur.parent && !ts.isSourceFile(cur.parent)) {
    const parent = cur.parent
    if (ts.isJsxElement(parent) || ts.isJsxFragment(parent)) {
      const kids = parent.children
      for (let i = kids.indexOf(cur as any) - 1; i >= 0; i--) {
        const found = findHeading(kids[i])
        if (found) return found
      }
    }
    const title = opening(parent) && (plain(attr(opening(parent)!, 'title')) ?? plain(attr(opening(parent)!, 'heading')))
    if (title && /^[A-Z]/.test(tagOf(parent))) return clean(title)
    cur = parent
  }
  return ''
}
function findHeading(n: ts.Node): string | undefined {
  if (HEADING_TAGS.has(tagOf(n))) return textOf(n).replace(new RegExp(`\\s*${DYN}\\s*`, 'g'), ' ').trim() || undefined
  let out: string | undefined
  ts.forEachChild(n, (c) => {
    out = findHeading(c) ?? out // the last one in the block is the nearest above
  })
  return out
}

/** The words of a list written out in code: strings, [value, label] pairs, or objects with a label. */
function literalWords(init: ts.Expression, sf: ts.SourceFile, ident = '', seen = new Set<string>()): string[] | undefined {
  while (ts.isAsExpression(init) || ts.isSatisfiesExpression(init) || ts.isParenthesizedExpression(init)) init = init.expression
  if (ts.isArrayLiteralExpression(init)) {
    const out = init.elements.map((e) => {
      if (ts.isStringLiteral(e)) return e.text
      if (ts.isArrayLiteralExpression(e)) {
        const s = e.elements.filter(ts.isStringLiteral)
        return s[s.length - 1]?.text
      }
      if (ts.isObjectLiteralExpression(e)) {
        const p = e.properties.find((x): x is ts.PropertyAssignment => ts.isPropertyAssignment(x) && ['label', 'name', 'title'].includes(x.name.getText()))
        return p && ts.isStringLiteral(p.initializer) ? p.initializer.text : undefined
      }
      return undefined
    })
    return out.every(Boolean) && out.length ? (out as string[]) : undefined
  }
  if (ts.isObjectLiteralExpression(init)) {
    const out = init.properties.map((p) => {
      if (!ts.isPropertyAssignment(p)) return undefined
      if (ts.isStringLiteral(p.initializer)) return p.initializer.text
      if (ts.isObjectLiteralExpression(p.initializer)) {
        const l = p.initializer.properties.find((x): x is ts.PropertyAssignment => ts.isPropertyAssignment(x) && ['label', 'name', 'title'].includes(x.name.getText()))
        return l && ts.isStringLiteral(l.initializer) ? l.initializer.text : undefined
      }
      return undefined
    })
    return out.every(Boolean) && out.length ? (out as string[]) : undefined
  }
  // Object.keys(X), Object.entries(X), X.filter(...)
  const inner = /\b([A-Z][A-Z0-9_]{2,})\b/.exec(init.getText())?.[1]
  return inner && inner !== ident ? listWords(sf, inner, seen) : undefined
}

/** A named list written as a literal, in this file or the file it is imported from. */
export function listWords(sf: ts.SourceFile, ident: string, seen = new Set<string>()): string[] | undefined {
  if (!ident) return undefined
  const key = `${sf.fileName}:${ident}`
  if (seen.has(key)) return undefined
  seen.add(key)
  let found: string[] | undefined
  const words = (init: ts.Expression) => literalWords(init, sf, ident, seen)
  const visit = (n: ts.Node) => {
    if (found) return
    if (ts.isVariableDeclaration(n) && n.name.getText() === ident && n.initializer) found = words(n.initializer)
    else if (ts.isImportDeclaration(n) && n.importClause?.namedBindings && ts.isNamedImports(n.importClause.namedBindings)) {
      const spec = n.importClause.namedBindings.elements.find((e) => e.name.getText() === ident)
      if (spec && ts.isStringLiteral(n.moduleSpecifier)) {
        const mod = n.moduleSpecifier.text
        const base = mod.startsWith('@/') ? path.join(SRC, mod.slice(2)) : mod.startsWith('.') ? path.resolve(path.dirname(sf.fileName), mod) : ''
        const file = ['.ts', '.tsx', '/index.ts'].map((x) => base + x).find((f) => base && fs.existsSync(f))
        if (file) found = listWords(ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS), (spec.propertyName ?? spec.name).getText(), seen)
      }
    } else ts.forEachChild(n, visit)
  }
  visit(sf)
  return found
}

/** The choices of a select: its written options, and any list it maps over. */
function selectChoices(node: El, sf: ts.SourceFile): string {
  const fixed: string[] = []
  const lists: string[] = []
  const visit = (c: ts.Node) => {
    if (tagOf(c) === 'option') {
      const t = textOf(c)
      if (t) fixed.push(t)
      else if (ts.isJsxElement(c)) lists.push('')
      return
    }
    if (ts.isCallExpression(c) && ts.isPropertyAccessExpression(c.expression) && c.expression.name.getText() === 'map') {
      const src = c.expression.expression.getText().replace(/\s+/g, ' ')
      const ident = /\b([A-Z][A-Z0-9_]{2,})\b/.exec(src)?.[1]
      const words = ident ? listWords(sf, ident) : undefined
      lists.push(words ? words.join(' / ') : `a list filled when the page loads (${src.slice(0, 50)})`)
      return
    }
    ts.forEachChild(c, visit)
  }
  ts.forEachChild(node, visit)
  const opt = opening(node) && attr(opening(node)!, 'options')
  if (opt?.startsWith('{')) {
    const ident = /\b([A-Z][A-Z0-9_]{2,})\b/.exec(opt)?.[1]
    const words = ident ? listWords(sf, ident) : undefined
    lists.push(words ? words.join(' / ') : `a list filled when the page loads (${opt.slice(1, -1).slice(0, 50)})`)
  }
  return [...fixed, ...lists.filter(Boolean)].join(' / ')
}

/** What the control is bound to in the code: the field it reads and writes. */
function binding(el: ts.JsxOpeningLikeElement): string {
  for (const p of ['value', 'checked', 'defaultValue', 'defaultChecked', 'selected']) {
    const v = attr(el, p)
    if (v?.startsWith('{')) return v.slice(1, -1).replace(/\s*(\?\?|\|\|)\s*(''|""|0|false|\[\])\s*$/, '').replace(/^String\((.+)\)$/, '$1').slice(0, 70)
  }
  for (const p of ['onSave', 'onChange', 'onCommit', 'onUpload', 'onSelect', 'onToggle']) {
    const v = attr(el, p)
    if (v?.startsWith('{')) return v.slice(1, -1).slice(0, 70)
  }
  return ''
}

/** How a file saves: the tables it writes, the platform routes it calls, the saving functions it imports. */
function savesThrough(text: string): string {
  const tables = new Set<string>()
  for (const m of text.matchAll(/\.from\(\s*['"]([\w-]+)['"]\s*\)\s*\.(insert|update|upsert|delete)\b/g)) tables.add(m[1])
  for (const m of text.matchAll(/\.from\(\s*['"]([\w-]+)['"]\s*\)[\s\S]{0,40}?\.(insert|update|upsert|delete)\(/g)) tables.add(m[1])
  const routes = new Set<string>()
  for (const m of text.matchAll(/fetch\(\s*[`'"](\/api\/[\w\-/\[\]${}.]+)/g)) routes.add(m[1].replace(/\$\{[^}]*\}?/g, '…'))
  const fns = new Set<string>()
  for (const m of text.matchAll(/import\s*\{([^}]+)\}\s*from\s*['"]@\/lib\/[\w\-/]+['"]/g)) {
    for (const name of m[1].split(',').map((s) => s.trim().split(/\s+as\s+/)[0])) {
      if (/^(create|update|save|delete|upsert|mark|record|set|add|remove|send|approve|propagate|convert|log|link|assign|cancel|confirm|regenerate|upload)[A-Z]/.test(name)) fns.add(name)
    }
  }
  const parts = []
  if (tables.size) parts.push(`tables ${[...tables].sort().join(', ')}`)
  if (routes.size) parts.push(`routes ${[...routes].sort().join(', ')}`)
  if (fns.size) parts.push(`${[...fns].sort().join(', ')}`)
  return parts.join('; ')
}

// ---------------------------------------------------------------------------
// Inputs that are not form controls in the code, so the reader cannot find them
// by tag: questions drawn as buttons from a list, and choices made by pressing
// one of several buttons. Each names its file and a piece of text that must
// still be in it.
// ---------------------------------------------------------------------------
type Extra = { screen?: string; group?: string; label: string; unit?: string; how: string; required?: string; field?: string; source?: string }
const INSTALLER_HOW: Record<string, string> = { text: 'typed, text', textarea: 'typed, free text', number: 'typed, number', yes_no: 'chosen: Yes / No', yes_no_unknown: 'chosen: Yes / No / Unknown' }
export const EXTRA_ROWS: { file: string; check: string; rows: () => Extra[] }[] = [
  {
    file: 'app/survey/[projectId]/installer-info/page.tsx',
    check: 'INSTALLER_INFO_CATEGORIES',
    rows: () =>
      INSTALLER_INFO_CATEGORIES.flatMap((c) =>
        c.fields.map((f) => ({
          group: c.label,
          label: f.label,
          unit: f.unit ?? '',
          how: f.type === 'select' ? `chosen: ${(f.options ?? []).map((o) => o.label).join(' / ')}` : f.type === 'checkbox_group' ? `chosen (several): ${(f.options ?? []).map((o) => o.label).join(' / ')}` : INSTALLER_HOW[f.type],
          required: f.dependsOn ? `no; shown when "${c.fields.find((x) => x.key === f.dependsOn)?.label ?? f.dependsOn}" is answered yes` : 'no',
          field: `site_info.${c.key}.${f.key}`,
          source: 'types/installer-info.types.ts (drawn by app/survey/[projectId]/installer-info/page.tsx)',
        }))
      ),
  },
]

/** Buttons drawn from a list inside the files read: choices a person makes that are not form controls. Counted, not read. */
export function buttonChoiceSites(): { file: string; count: number }[] {
  const out: { file: string; count: number }[] = []
  for (const file of Object.keys(WEB_FILES)) {
    const full = path.join(SRC, file)
    const sf = ts.createSourceFile(full, fs.readFileSync(full, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
    let count = 0
    const visit = (n: ts.Node, inMap: boolean) => {
      const here = inMap || (ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression) && n.expression.name.getText() === 'map')
      if (here && tagOf(n) === 'button') count++
      ts.forEachChild(n, (c) => visit(c, here))
    }
    visit(sf, false)
    if (count) out.push({ file, count })
  }
  return out
}

export function webRows(): { rows: WebRow[]; coverage: ReturnType<typeof checkWebCoverage>; unlabelled: string[]; dropped: string[] } {
  const coverage = checkWebCoverage()
  const rows: WebRow[] = []
  const unlabelled: string[] = []
  const dropped: string[] = []
  const usedKeys = new Set<string>()
  for (const [file, meta] of Object.entries(WEB_FILES)) {
    const full = path.join(SRC, file)
    const text = fs.readFileSync(full, 'utf8')
    const sf = ts.createSourceFile(full, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
    const saves = savesThrough(text)
    const cuts = (meta.split ?? []).map((s) => {
      const at = text.indexOf(s.marker)
      if (at < 0) throw new Error(`Marker "${s.marker}" is no longer in survey-system/src/${file}`)
      return { ...s, at }
    })
    const order: Record<string, number> = {}
    const feeds = (bound: string) =>
      `${bound ? `\`${bound}\`` : 'no field readable on the control'}${saves ? `. This file saves through: ${saves}` : '. This file saves nothing itself: the value is handed to the page that uses it'} (NOT PROVED per input)`
    const push = (r: Omit<WebRow, 'order' | 'isNew' | 'stage'>) => rows.push({ ...r, stage: meta.stage, order: (order[r.screen] = (order[r.screen] ?? 0) + 1), isNew: false })
    const seenRadio = new Set<string>()

    const visit = (node: ts.Node) => {
      const el = opening(node)
      const tag = el?.tagName.getText() ?? ''
      if (el && CONTROLS[tag] !== undefined) one(node as El, el, tag)
      // A confirmation that makes the person type a word: the box is drawn by ui/confirm-dialog.tsx
      const word = el && plain(attr(el, 'requireText'))
      if (el && word) {
        const line = sf.getLineAndCharacterOfPosition(el.getStart()).line + 1
        push({ screen: 'O16 Send again', group: [meta.today, plain(attr(el, 'title'))].filter(Boolean).join(': '), label: `Type ${word} to confirm`, unit: '', how: `typed, the word ${word}`, required: `yes: the button stays off until ${word} is typed`, cell: feeds(''), source: `survey-system/src/${file}:${line}` })
      }
      ts.forEachChild(node, visit)
    }
    const one = (node: El, el: ts.JsxOpeningLikeElement, tag: string) => {
      const type = plain(attr(el, 'type')) ?? (tag === 'input' || tag === 'Input' ? 'text' : '')
      const pos = el.getStart()
      const line = sf.getLineAndCharacterOfPosition(pos).line + 1
      const source = `survey-system/src/${file}:${line}`
      if (type === 'hidden') return
      if (attr(el, 'readOnly') === 'true') return void dropped.push(`${source}: shown only, cannot be typed in`)
      const cut = cuts.filter((c) => c.at <= pos).pop()
      const screen = cut?.screen ?? meta.screen
      const today = cut?.today ?? meta.today ?? ''
      if (screen === 'drop') return void dropped.push(`${source}: ${today}`)
      const bound = binding(el)
      const key = Object.keys(NO_WORDS).concat(Object.keys(FROM_LIST)).find((k) => k.startsWith(`${file}|`) && (k.endsWith(`|${tag}`) || bound.includes(k.split('|')[1])))
      const group = cut ? today : [today, headingFor(node)].filter(Boolean).join(': ')

      let how = (tag === 'input' || tag === 'Input') && INPUT_TYPE[type] !== undefined ? INPUT_TYPE[type] : CONTROLS[tag]
      if (attr(el, 'type')?.startsWith('{')) how = 'typed (text, email, phone or number: set where it is used)'
      const isSelect = tag === 'select' || tag === 'Select' || tag === 'InlineSelectField'
      const choices = isSelect ? selectChoices(node, sf) : ''
      if (choices) how = `${how}: ${choices}`
      if (type === 'file' && attr(el, 'accept')) how = `file (${plain(attr(el, 'accept')) ?? 'kinds set in code'})`
      if (attr(el, 'disabled') === 'true') how = `shown, cannot be changed (${how})`
      const req = attr(el, 'required')
      const base = { screen, group, unit: plain(attr(el, 'unit')) ?? plain(attr(el, 'suffix')) ?? '', source }
      const required = (wrapped?: boolean) =>
        req === 'true' || wrapped ? 'yes (marked required on the control)' : req ? `when ${req.slice(1, -1).slice(0, 50)}` : 'no mark on the control (checks made on save are not read)'

      if (key && FROM_LIST[key]) {
        if (!text.includes(FROM_LIST[key].check)) throw new Error(`"${FROM_LIST[key].check}" is no longer in survey-system/src/${file}`)
        usedKeys.add(key)
        for (const it of FROM_LIST[key].items()) push({ ...base, group: it.group ?? group, label: it.label, unit: it.unit ?? base.unit, how: it.how ?? how, required: required(), cell: feeds(bound) })
        return
      }
      if (key && NO_WORDS[key]) {
        const rule = NO_WORDS[key]
        if (!text.includes(rule.check)) throw new Error(`"${rule.check}" is no longer in survey-system/src/${file}`)
        usedKeys.add(key)
        if (rule.drop) return void dropped.push(`${source}: ${rule.drop}`)
        push({ ...base, label: rule.label!, how, required: required(), cell: feeds(bound) })
        return
      }

      const found = labelFor(node, sf)
      const list = repeatedOver(node, sf)
      // One of a set of radio buttons drawn from a list: one row for the set
      if (type === 'radio') {
        const set = `${plain(attr(el, 'name')) ?? bound}@${screen}`
        if (seenRadio.has(set)) return
        seenRadio.add(set)
        const question = headingFor(node)
        if (!list && !found) return void unlabelled.push(`${source} <${tag} type=radio> bound to ${bound}`)
        push({ ...base, group: today, label: list ? question || `[no words above the choices]` : found!.label, how: list ? `chosen, one of: ${list.join(' / ')}` : 'chosen, one of a set', required: required(), cell: feeds(bound) })
        return
      }
      // A control repeated over a written-out list, its label taken from each item
      if (found && found.label.includes(DYN) && list) {
        for (const item of list) push({ ...base, label: clean(found.label.replace(DYN, item)), how, required: required(found.required), cell: feeds(bound) })
        return
      }
      let label = found?.label
      if (label?.includes(DYN)) label = clean(label.replace(new RegExp(DYN, 'g'), '(its name)'))
      if (!label && isSelect && choices) label = `[no label; the first choice reads "${choices.split(' / ')[0]}"]`
      if (!label) return void unlabelled.push(`${source} <${tag}${type ? ` type=${type}` : ''}> bound to ${bound || 'nothing readable'}`)
      push({ ...base, label, how, required: required(found?.required), cell: feeds(bound) })
    }
    visit(sf)

    for (const extra of EXTRA_ROWS.filter((x) => x.file === file)) {
      const at = text.indexOf(extra.check)
      if (at < 0) throw new Error(`"${extra.check}" is no longer in survey-system/src/${file}`)
      const line = sf.getLineAndCharacterOfPosition(at).line + 1
      for (const r of extra.rows()) push({ screen: r.screen ?? meta.screen, group: [meta.today, r.group].filter(Boolean).join(': '), label: r.label, unit: r.unit ?? '', how: r.how, required: r.required ?? 'no', cell: feeds(r.field ?? ''), source: `survey-system/src/${r.source ?? `${file}:${line}`}` })
    }
  }
  const idle = Object.keys(NO_WORDS).concat(Object.keys(FROM_LIST)).filter((k) => !usedKeys.has(k))
  if (idle.length) throw new Error(`Rules that matched no control (the code has moved): ${idle.join('; ')}`)
  if (unlabelled.length) throw new Error(`Web controls whose words could not be read:\n  ${unlabelled.join('\n  ')}`)
  return { rows, coverage, unlabelled, dropped }
}

if (require.main === module) {
  const { rows, coverage, dropped } = webRows()
  for (const r of rows) console.log([r.screen, r.order, r.group, r.label, r.how, r.required.slice(0, 12), r.cell.slice(0, 60), r.source.replace('survey-system/src/', '')].join(' | '))
  console.log(`\nweb rows ${rows.length}; files read ${coverage.read}; files skipped with a reason ${coverage.skipped}; scan input sites on the web ${coverage.scanSites}`)
  console.log(`\nButtons drawn from a list (choices the reader does not read): ${buttonChoiceSites().map((b) => `${b.file} ${b.count}`).join('; ')}`)
  console.log(`\nControls read and left out, each with its reason (${dropped.length}):\n${dropped.join('\n')}`)
}
