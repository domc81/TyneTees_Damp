/**
 * Capture register, actions: every press a person can make, in the web
 * platform and the surveyor app, read from the code and sorted into
 *
 *   changes  the press saves, deletes, sends or submits something
 *   chooses  the press sets a value the screen keeps (a choice)
 *   door     the press only goes to another screen (SCREENS.md lists doors)
 *   view     the press only shows, hides, opens or closes something on the screen
 *
 * Only "changes" and "chooses" become register rows (standard v1.8, section 3.6).
 * Doors and view presses are counted and listed by the stand-alone run:
 *
 *   cd survey-system && npx tsx scripts/blueprint/action-register.ts [--all]
 *
 * Read-only: it parses .tsx files and never runs them.
 *
 * It stops with an error when a file that handles a press is neither mapped to
 * a screen (ACTION_FILES, or the web and app input maps) nor listed with a
 * reason (ACTION_NOT_READ); when the scan lists an action site it does not
 * know; or when a press can be sorted into no class.
 */
import * as fs from 'fs'
import * as path from 'path'
import ts from 'typescript'
import { WEB_FILES, WEB_NOT_CAPTURE, listWords } from './web-register'

const REPO = path.resolve(__dirname, '../../..')
const ROOTS = { web: path.join(REPO, 'survey-system/src'), app: path.join(REPO, 'mobile') }
type Tree = keyof typeof ROOTS

export interface ActionRow {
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

type Split = { marker: string; screen: string; today?: string }
type Mapped = { stage: string; screen: string; today?: string; split?: Split[] }

// ---------------------------------------------------------------------------
// Files that handle a press and hold no input control (those are mapped in
// web-register.ts and APP_FILES below). Keys are "web:<path under src>" or
// "app:<path under mobile>".
// ---------------------------------------------------------------------------
const web = (stage: string, screen: string, today?: string): Mapped => ({ stage, screen, today })
export const ACTION_FILES: Record<string, Mapped> = {
  'web:components/today/TodayHome.tsx': web('Office', 'W01 Today'),
  'web:components/today/OlderSection.tsx': web('Office', 'W01 Today', 'Older jobs'),
  'web:components/today/TaskCard.tsx': web('Office', 'W01 Today', 'A job card'),
  'web:components/today/TaskGroup.tsx': web('Office', 'W01 Today', 'A group of job cards'),
  'web:components/today/TaskMenu.tsx': web('Office', 'W01 Today', 'The menu on a job card'),
  'web:components/today/Placeholders.tsx': web('Office', 'W01 Today'),
  'web:components/job/JobScreen.tsx': web('Office', 'W04 Job page'),
  'web:components/job/JobView.tsx': web('Office', 'W04 Job page'),
  'web:components/review/ReviewScreen.tsx': web('Office', 'W05 Review and send'),
  'web:components/review/DecisionBar.tsx': web('Office', 'W05 Review and send'),
  'web:components/review/Issues.tsx': web('Office', 'W05 Review and send', 'Worth adding before you send'),
  'web:components/review/ReviewMenu.tsx': web('Office', 'W05 Review and send', 'The menu'),
  'web:components/search/JobSearch.tsx': web('Office', 'O05 Job search'),
  'web:components/search/SearchDialog.tsx': web('Office', 'O05 Job search'),
  'web:components/NotificationBell.tsx': web('Office', 'O09 Notification bell'),
  'web:components/offline/InstallHint.tsx': web('Office', 'H01 My surveys', 'Surveys list: install hint (goes with the web wizard)'),
  'web:components/offline/OfflineReadyBadge.tsx': web('Office', 'H01 My surveys', 'Surveys list: offline badge (goes with the web wizard)'),
  'web:components/offline/SyncStatusPill.tsx': web('Office', 'H01 My surveys', 'Surveys list: waiting to send (goes with the web wizard)'),
  'web:components/report/PhotoLightbox.tsx': web('Customer', 'W40 Report', 'Customer report page: a photo, enlarged'),
  'web:components/prices/PriceBook.tsx': web('Admin', 'W18 Price book', 'Price book'),
  'web:components/prices/PreviewPanel.tsx': web('Admin', 'W18 Price book', 'Price book: five example jobs'),
  'web:components/admin/PricingSmokeCheck.tsx': web('Admin', 'W18 Price book', 'Price check against the five example jobs'),
  'web:components/admin/PricingChangeLog.tsx': web('Admin', 'W18 Price book', 'Recent price changes'),
  'web:components/admin/PricingSaveConfirm.tsx': web('Admin', 'O13 Confirm price changes'),
  'web:components/setup/SetupList.tsx': web('Admin', 'W17 Admin', 'Setup checklist (goes: the Admin menu is the one menu)'),
}

// Files that handle a press and are not read, each with its reason.
const GOES_WIZARD = 'web wizard: goes (D2, D13); the app captures the same survey'
export const ACTION_NOT_READ: Record<string, string> = {
  'web:app/error.tsx': 'error page: "Try again" only',
  'web:app/not-found.tsx': 'page-not-found: a way back only',
  'web:components/PublicErrorFallback.tsx': 'error page on a customer link: "Try again" only',
  'web:components/job/Fold.tsx': 'the control itself: a section that folds open and shut',
  'web:app/survey/[projectId]/wizard/page.tsx': GOES_WIZARD,
  'web:components/wizard/AudioRecorder.tsx': GOES_WIZARD,
  'web:components/wizard/SurveyContextHeader.tsx': GOES_WIZARD,
  'web:components/wizard/UrgencySelector.tsx': GOES_WIZARD,
  'web:components/wizard/WizardStepper.tsx': GOES_WIZARD,
  'web:components/training/TableOfContents.tsx': 'training pages: go (D5)',
  'web:components/training/TrainingImage.tsx': 'training pages: go (D5)',
}

// ---------------------------------------------------------------------------
const HANDLER = /^on[A-Z]/
const DOM_PRESS = new Set(['onClick', 'onPress', 'onSubmit', 'onLongPress', 'onValueChange', 'onChange'])
const SCAN_ACTION = /\bon(?:Click|Press|Submit|LongPress|ValueChange|Change)\s*=/

// What a handler's code shows it does. Checked in this order.
const CHANGES =
  /\bawait\b|\bfetch\(|\.from\(|\.rpc\(|\.(insert|update|upsert|delete|remove|upload)\(|\b(create|update|save|delete|upsert|mark|record|send|approve|propagate|convert|log|link|unlink|assign|cancel|confirm|regenerate|upload|publish|unpublish|finalise|finalize|submit|remove|add|apply|accept|dismiss|discard|reset|extend|download|export|generate|copy|sign|retry|sync|restore|duplicate|move|reorder|toggle|set|put|patch|write|commit|release|complete|reopen|resend|print|share|clear|wipe|lock|unlock|start|stop|take|pick|capture|attach|rotate|flush|enqueue|refresh)[A-Z]\w*\(|\bhandle[A-Z]\w*\(|\bmutate\(|\bdispatch\(|navigator\.clipboard|window\.print\(|\.click\(\)/
const DOOR = /\brouter\.(push|replace|back|navigate|dismiss|dismissTo)\(|\bnavigation\.\w+\(|window\.location|window\.open\(|Linking\.\w+\(|\bgoBack\(|\bback\(\)|\bhistory\.back\(/
// A setter that only changes what is on show
const VIEW_SETTER = /^set(Show|Open|Is[A-Z]\w*Open|IsOpen|Expanded|Collapsed|Active|ActiveTab|Tab|Menu|MenuOpen|Editing|Hover|Hovered|View|ViewMode|Modal|Dropdown|Confirm|Confirming|Preview|Visible|Focused|Lightbox|Sheet|Pending|Anchor|Highlight|Zoom|Page|Sidebar|MobileOpen|Mounted|Dragging|Pad|Picker|Adding|Creating|Busy|Loading|Error|Problem|Message|Dismissed|Scroll|Index|Cursor|Step|Mode|Tip|Help|Search(Open)?|Query|Filter|Sort|Show\w*|\w*Open|\w*Visible|\w*Expanded|\w*Modal|\w*Dialog|\w*Sheet|\w*Menu|\w*Dropdown|\w*Filter|\w*Query|\w*Tab|\w*Step|\w*Mode|\w*Editing|\w*Preview|Editing\w*|Selected\w*|Expanded\w*|Details|More|Upwards|All|Opened|Tried|ActiveSectionKey|ActiveSurveyType|WeekStart|Date|Text|Torch|Shot|Outcome|Unsent|OtherUnsent|DrawerConvertFlow)$/
const VIEW_PROP = /^on(Close|Cancel|Dismiss|Back|Open|Toggle|Expand|Collapse|Hide|Show|Blur|Focus|KeyDown|KeyUp|KeyPress|Mouse\w+|Pointer\w+|Touch\w+|Scroll\w*|Layout|Load\w*|Error|Drag\w+|Drop|Animation\w+|Transition\w+|RequestClose|OpenChange|EndReached|Refresh|ContentSizeChange|Input|Paste|Wheel|Resize|Ready|Mount|Retry\w*|Press(In|Out)|Dates?Set|Event\w*|Select(ion)?Change|Done)$/

const opening = (n: ts.Node): ts.JsxOpeningLikeElement | undefined => (ts.isJsxElement(n) ? n.openingElement : ts.isJsxSelfClosingElement(n) ? n : undefined)
const tagOf = (n: ts.Node) => opening(n)?.tagName.getText() ?? ''
const DYN = '\u2026'

function wordsOfExpr(e: ts.Expression): string {
  if (ts.isStringLiteral(e) || ts.isNoSubstitutionTemplateLiteral(e)) return e.text
  if (ts.isParenthesizedExpression(e)) return wordsOfExpr(e.expression)
  if (ts.isConditionalExpression(e)) {
    const arms = [wordsOfExpr(e.whenTrue), wordsOfExpr(e.whenFalse)].filter((x) => x && x !== DYN)
    return [...new Set(arms)].join(' / ')
  }
  if (ts.isBinaryExpression(e) && (e.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken || e.operatorToken.kind === ts.SyntaxKind.BarBarToken || e.operatorToken.kind === ts.SyntaxKind.QuestionQuestionToken)) return wordsOfExpr(e.right)
  if (ts.isTemplateExpression(e)) return e.head.text + e.templateSpans.map((sp) => (wordsOfExpr(sp.expression) || DYN) + sp.literal.text).join('')
  if (ts.isJsxElement(e) || ts.isJsxFragment(e) || ts.isJsxSelfClosingElement(e)) return textOf(e)
  if (ts.isIdentifier(e) || ts.isPropertyAccessExpression(e) || ts.isCallExpression(e)) return DYN
  return ''
}
function textOf(n: ts.Node): string {
  let out = ''
  const visit = (c: ts.Node) => {
    if (ts.isJsxAttributes(c)) return
    if (ts.isJsxText(c)) out += ` ${c.getText()}`
    else if (ts.isJsxExpression(c)) {
      if (c.expression) out += ` ${wordsOfExpr(c.expression)}`
    } else ts.forEachChild(c, visit)
  }
  ts.forEachChild(n, visit)
  return clean(out)
}
const clean = (s: string) =>
  s
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/&nbsp;/g, ' ')
    .replace(/&times;/g, '×')
    .replace(/&larr;|&rarr;/g, '')
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.])/g, '$1')
    .trim()
const isWords = (s: string | undefined): s is string => !!s && s.replace(new RegExp(`[${DYN}\\W]`, 'g'), '').length >= 2

function attrNode(el: ts.JsxOpeningLikeElement, name: string) {
  return el.attributes.properties.find((a): a is ts.JsxAttribute => ts.isJsxAttribute(a) && a.name.getText() === name)
}
function attrWords(el: ts.JsxOpeningLikeElement, name: string): string | undefined {
  const a = attrNode(el, name)
  if (!a?.initializer) return undefined
  if (ts.isStringLiteral(a.initializer)) return a.initializer.text
  if (ts.isJsxExpression(a.initializer) && a.initializer.expression) return wordsOfExpr(a.initializer.expression) || undefined
  return undefined
}

/** The words on a pressable thing: its label, its text, or the name of its icon. */
function labelOf(node: ts.Node): string {
  const el = opening(node)!
  for (const p of ['label', 'title', 'aria-label', 'accessibilityLabel', 'text', 'confirmLabel', 'actionLabel', 'cta', 'placeholder']) {
    const v = attrWords(el, p)
    if (isWords(v)) return clean(v).replace(new RegExp(DYN, 'g'), '(its name)')
  }
  const t = textOf(node)
  if (isWords(t)) return t.replace(new RegExp(DYN, 'g'), '(its name)').slice(0, 90)
  // An icon button: name the icon
  let icon = ''
  const find = (c: ts.Node) => {
    if (icon) return
    const tag = tagOf(c)
    if (tag && /^[A-Z]/.test(tag) && c !== node && !/^(Text|View|Pressable|Fragment|Link)$/.test(tag)) icon = attrWords(opening(c)!, 'name') ?? tag
    else ts.forEachChild(c, find)
  }
  ts.forEachChild(node, find)
  if (icon) return `[button with no words: ${icon.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase()} icon]`
  // A button drawn once for each item of a list, showing that item's own name
  for (let a: ts.Node = node.parent; a && !ts.isSourceFile(a); a = a.parent) {
    if (ts.isCallExpression(a) && ts.isPropertyAccessExpression(a.expression) && a.expression.name.getText() === 'map') {
      const words = listWords(node.getSourceFile(), /\b([A-Z][A-Z0-9_]{2,})\b/.exec(a.expression.expression.getText())?.[1] ?? '')
      return words ? `[one button each: ${words.join(' / ')}]` : '[one button for each item of a list filled when the page loads]'
    }
  }
  return ''
}

type Kind = 'changes' | 'chooses' | 'door' | 'view' | 'input' | 'prop'
interface Press {
  tree: Tree
  file: string
  pos: number
  line: number
  tag: string
  attr: string
  label: string
  kind: Kind
  does: string // what the handler calls
  prop?: string // when handed to the parent: the prop's name
  component: string // the function component it sits in
  dynamicLabel: boolean // its words come from data
}

interface FileInfo {
  tree: Tree
  file: string
  sf: ts.SourceFile
  text: string
  fns: Map<string, ts.Node> // local functions and arrow consts, by name
}

function load(tree: Tree, file: string): FileInfo {
  const full = path.join(ROOTS[tree], file)
  const text = fs.readFileSync(full, 'utf8')
  const sf = ts.createSourceFile(full, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const fns = new Map<string, ts.Node>()
  const visit = (n: ts.Node) => {
    if (ts.isFunctionDeclaration(n) && n.name && n.body) fns.set(n.name.text, n.body)
    if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.initializer) {
      let init: ts.Expression = n.initializer
      // useCallback(() => ..., [deps])
      if (ts.isCallExpression(init) && /^(useCallback|React\.useCallback|useEvent|debounce|useDebouncedCallback)$/.test(init.expression.getText()) && init.arguments[0]) init = init.arguments[0]
      if (ts.isArrowFunction(init) || ts.isFunctionExpression(init)) fns.set(n.name.text, init.body)
    }
    ts.forEachChild(n, visit)
  }
  visit(sf)
  return { tree, file, sf, text, fns }
}

/** A handler's code, with the local functions it calls folded in (three levels). */
function expand(info: FileInfo, expr: ts.Expression): string {
  const seen = new Set<string>()
  const body = (e: ts.Node, depth: number): string => {
    let text = e.getText()
    if (depth > 3) return text
    const names = new Set<string>()
    const visit = (n: ts.Node) => {
      if (ts.isIdentifier(n) && info.fns.has(n.text) && !seen.has(n.text)) names.add(n.text)
      ts.forEachChild(n, visit)
    }
    visit(e)
    for (const name of names) {
      seen.add(name)
      text += `\n/* ${name} */ ${body(info.fns.get(name)!, depth + 1)}`
    }
    return text
  }
  return body(expr, 1)
}

/** The props of the component a node sits in. */
function enclosingComponent(n: ts.Node): { name: string; props: Set<string> } {
  for (let a: ts.Node = n.parent; a && !ts.isSourceFile(a); a = a.parent) {
    const fn = ts.isFunctionDeclaration(a) || ts.isArrowFunction(a) || ts.isFunctionExpression(a) ? a : undefined
    if (!fn) continue
    const name = ts.isFunctionDeclaration(fn) ? fn.name?.text : ts.isVariableDeclaration(fn.parent) ? fn.parent.name.getText() : ts.isCallExpression(fn.parent) && ts.isVariableDeclaration(fn.parent.parent) ? fn.parent.parent.name.getText() : undefined
    if (!name || !/^[A-Z]/.test(name)) continue
    const props = new Set<string>()
    const p = fn.parameters[0]
    if (p && ts.isObjectBindingPattern(p.name)) for (const e of p.name.elements) props.add((e.propertyName ?? e.name).getText()), props.add(e.name.getText())
    if (p && ts.isIdentifier(p.name)) props.add(`${p.name.text}.*`)
    return { name, props }
  }
  return { name: '', props: new Set() }
}

const callsOf = (code: string): string => {
  const out = new Set<string>()
  for (const m of code.matchAll(/fetch\(\s*[`'"](\/api\/[\w\-/\[\]${}.]+)/g)) out.add(`route ${m[1].replace(/\$\{[^}]*\}?/g, '…')}`)
  for (const m of code.matchAll(/\.from\(\s*['"]([\w-]+)['"]\s*\)[\s\S]{0,60}?\.(insert|update|upsert|delete)\(/g)) out.add(`table ${m[1]} (${m[2]})`)
  for (const m of code.matchAll(/\.storage\s*\.from\(\s*['"]([\w-]+)['"]\s*\)[\s\S]{0,40}?\.(upload|remove)\(/g)) out.add(`files in ${m[1]} (${m[2]})`)
  for (const m of code.matchAll(/\b((?:create|update|save|delete|upsert|mark|record|send|approve|propagate|convert|log|link|unlink|assign|cancel|confirm|regenerate|upload|publish|unpublish|finalise|submit|remove|add|apply|accept|extend|download|export|generate|sign|sync|move|resend|reopen|release|complete)[A-Z]\w*)\(/g)) out.add(m[1])
  return [...out].slice(0, 6).join(', ')
}

const INPUT_TAGS = /^(input|select|textarea|Input|Select|Textarea|TextInput|NumberField|PriceInput|TextField|NotesField|InlineField|InlineTextareaField|InlineSelectField|InlineDateField|SectionDefaultAdjInput|SearchField|SlotPicker|SurveyorSelect|ChipGroup|Segmented|SegmentedControl|TrafficLight|DefectTile|IssueTile|Chip|ChoiceChip|SwitchCard|Stepper|StepCapsule|DayPicker|NumberPad|MeterCamera|Elevation|PhotoStrip|ToggleSwitch|AddToCFCheckbox|FieldControl|Switch)$/

function classify(info: FileInfo, node: ts.Node, a: ts.JsxAttribute): Pick<Press, 'kind' | 'does' | 'prop'> {
  const tag = tagOf(node)
  const name = a.name.getText()
  const expr = a.initializer && ts.isJsxExpression(a.initializer) ? a.initializer.expression : undefined
  if (!expr) return { kind: 'view', does: '' }
  if (opening(node) && attrWords(opening(node)!, 'aria-hidden') === 'true') return { kind: 'view', does: '' }
  // A change handler on an input control is the input itself, already a row
  if ((name === 'onChange' || name === 'onValueChange' || name === 'onChangeText' || name === 'onBlur' || name === 'onSave' || name === 'onCommit' || name === 'onToggle' || name === 'onSelect') && INPUT_TAGS.test(tag)) return { kind: 'input', does: '' }
  if (INPUT_TAGS.test(tag) && name !== 'onClick' && name !== 'onPress') return { kind: 'input', does: '' }
  const comp = enclosingComponent(node)
  const head = expr.getText().replace(/\s+/g, ' ')
  // Handed straight to the parent: onClick={onConfirm} or onClick={props.onConfirm} or () => onConfirm(x)
  const code = expand(info, expr)
  const propCalls = [...comp.props].filter((p) => HANDLER.test(p) && new RegExp(`(^|[^\\w.])${p}\\b`).test(code))
  const viaProps = [...code.matchAll(/\bprops\.(on[A-Z]\w*)/g)].map((m) => m[1])
  const handed = [...new Set([...propCalls, ...viaProps])]
  const acts = code
    .replace(/\bset[A-Z]\w*\(/g, 'SETTER(')
    .replace(/\b(router|navigation)\.\w+\(/g, 'NAV(')
    .replace(/\.(stopPropagation|preventDefault)\(\)/g, '')
    .replace(/localStorage\.\w+\(/g, 'LOCAL(')
  if (TRIVIAL.test(head)) return { kind: 'view', does: '' }
  if (CHANGES.test(acts)) return { kind: 'changes', does: callsOf(code) || head.slice(0, 80), prop: handed.find((p) => !VIEW_PROP.test(p)) }
  if (DOOR.test(code) || /^(goBack|onBack|back)$/.test(head)) {
    // It leaves the screen. Does it also do something first?
    const before = acts.replace(/NAV\([^;\n]*/g, '')
    const did = [...before.matchAll(/(?<![\w.])([a-z]\w*)\(/g)].map((m) => m[1]).filter((c) => !info.fns.has(c) && !comp.props.has(c) && /^(edit|remove|erase|discard|save|submit|send|add|set|update|delete)\w*$/.test(c))
    if (did.length) return { kind: 'changes', does: [...new Set(did)].join(', ') }
    return { kind: 'door', does: '' }
  }
  if (/\btoggleTheme\b/.test(code)) return { kind: 'chooses', does: 'light or dark theme, kept on this computer' }
  const real = handed.filter((p) => !VIEW_PROP.test(p))
  if (real.length) return { kind: 'prop', does: '', prop: real[0] }
  if (handed.length) return { kind: 'prop', does: 'VIEWISH', prop: handed[0] }
  const setters = [...code.matchAll(/\b(set[A-Z]\w*)\(/g)].map((m) => m[1])
  const choosing = setters.filter((s) => !VIEW_SETTER.test(s))
  if (choosing.length) return { kind: 'chooses', does: [...new Set(choosing)].slice(0, 3).join(', ') }
  if (setters.length) return { kind: 'view', does: '' }
  if (/^(\(\)\s*=>\s*)?(\{\s*\}|undefined|null|noop)$/.test(head) || /stopPropagation\(\)|preventDefault\(\)|\.focus\(\)|\.scrollTo|scrollIntoView|\.blur\(\)|\.current\??\.\w+\(/.test(code)) return { kind: 'view', does: '' }
  // It calls something that lives outside this file (a hook, a store, a helper): that does something,
  // unless every call is one known to only show things or only to leave the screen.
  const outside = [...code.matchAll(/(?<![\w.])([a-zA-Z_]\w*(?:\??\.[a-zA-Z_]\w*)*)\(/g)]
    .map((m) => m[1])
    .filter((c) => !/^(if|for|while|switch|return|void|typeof|catch|function|guard|choose|Number|String|Boolean|Math\.\w+|JSON\.\w+|Object\.\w+|Array\.\w+|Date|parseFloat|parseInt|console\.\w+|e\.\w+|event\.\w+|ev\.\w+|toast\.\w+|toast|Haptics\.\w+|haptic\w*|set[A-Z]\w*|requestAnimationFrame|setTimeout|clearTimeout)$/.test(c))
    .filter((c) => !info.fns.has(c) && !comp.props.has(c))
    .filter((c) => !/\.(map|filter|find|some|every|includes|trim|slice|replace|toString|toFixed|join|split|push|concat|has|get|keys|values|entries|test|match|startsWith|endsWith|toLowerCase|toUpperCase|forEach|reduce|sort|indexOf|catch|then|finally|stopPropagation|preventDefault)$/.test(c))
  const last = (c: string) => c.split(/\??\./).pop()!
  if (outside.length) {
    if (outside.every((c) => VIEW_CALLS.test(last(c)))) return { kind: 'view', does: '' }
    if (outside.every((c) => VIEW_CALLS.test(last(c)) || DOOR_CALLS.test(last(c)))) return { kind: 'door', does: '' }
    return { kind: 'changes', does: [...new Set(outside.filter((c) => !VIEW_CALLS.test(last(c)) && !DOOR_CALLS.test(last(c))))].slice(0, 4).join(', ') }
  }
  if (/^[a-z]\w*\.[a-z]\w*$/.test(head) && !comp.props.has(head.split('.')[0]) && !VIEW_CALLS.test(head.split('.')[1]) && !DOOR_CALLS.test(head.split('.')[1])) return { kind: 'changes', does: head }
  return { kind: 'prop', does: '', prop: head.slice(0, 60) }
}
// Handlers that only sort, fold, page, open an editor or answer a key press
const TRIVIAL = /^(\(\w*\)\s*=>\s*)?(toggleSort|toggleSection|toggleSectionCollapse|onToggleCollapse|toggleSummary|toggle|handleKeyDown|onKeyDown|onDialogKeyDown|handleEditSection|startDelete|load|onBookingClick|handleNotificationClick|toggleMobileSection|remember|r\.sectionDeltas)\b|^\(e\) => e\.stopPropagation\(\)$|^\(\) => void (load|reload|review\.reload)\(\)$/
const VIEW_CALLS = /^(reload|refetch|refresh|request|requestPermission|openSheet|openMenu|show|hide|focus|blur|scrollTo\w*|close|open|expand|collapse|measure|announce|select\w*Text|onClose|dismiss|toggleSummary|get\w*|is\w*|has\w*|format\w*|String|useRef)$/
const DOOR_CALLS = /^(navigate|openPhoto|call|openURL|openJob|openSurvey|openRoom|openWorks|openStage|go\w*|ask|push|replace|back|href|home|NAV|dismissTo)$/

function pressesIn(info: FileInfo): { presses: Press[]; wiring: { component: string; prop: string; kind: Kind; does: string; pos: number; upProp?: string }[] } {
  const presses: Press[] = []
  const wiring: { component: string; prop: string; kind: Kind; does: string; pos: number; upProp?: string }[] = []
  const visit = (node: ts.Node) => {
    const el = opening(node)
    if (el) {
      const tag = el.tagName.getText()
      const custom = /^[A-Z]/.test(tag)
      for (const a of el.attributes.properties) {
        if (!ts.isJsxAttribute(a)) continue
        const name = a.name.getText()
        if (!HANDLER.test(name)) continue
        const isPress = DOM_PRESS.has(name) && (!custom || name === 'onClick' || name === 'onPress' || name === 'onLongPress' || name === 'onSubmit')
        const c = classify(info, node, a)
        const pos = el.getStart()
        if (custom && !isPress) {
          // A handler handed down to one of the project's own components: the press is drawn there
          if (c.kind !== 'input') wiring.push({ component: tag, prop: name, kind: c.kind, does: c.does, pos, upProp: c.prop })
          continue
        }
        if (custom && (name === 'onClick' || name === 'onPress' || name === 'onLongPress')) {
          // <Button onPress=...>: the press is here, and it is also wiring for a component that draws its own press
          wiring.push({ component: tag, prop: name, kind: c.kind, does: c.does, pos, upProp: c.prop })
        }
        if (c.kind === 'input') continue
        presses.push({ tree: info.tree, file: info.file, pos, line: info.sf.getLineAndCharacterOfPosition(pos).line + 1, tag, attr: name, label: name === 'onSubmit' ? submitLabel(node) : labelOf(node), ...c, component: enclosingComponent(node).name, dynamicLabel: ['label', 'accessibilityLabel', 'aria-label', 'title'].some((k) => attrNode(el, k)?.initializer && !isWords(attrWords(el, k))) })
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(info.sf)
  return { presses, wiring }
}
function submitLabel(form: ts.Node): string {
  let out = ''
  const visit = (c: ts.Node) => {
    if (out) return
    const el = opening(c)
    if (el && attrWords(el, 'type') === 'submit') out = labelOf(c)
    else ts.forEachChild(c, visit)
  }
  ts.forEachChild(form, visit)
  return out || '[form sent with Enter]'
}

// ---------------------------------------------------------------------------
function walk(dir: string): string[] {
  if (!fs.existsSync(dir)) return []
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.name === 'node_modules' || e.name.startsWith('.') ? [] : e.isDirectory() ? walk(path.join(dir, e.name)) : e.name.endsWith('.tsx') && !/\.test\.tsx$/.test(e.name) ? [path.join(dir, e.name)] : []))
}

export function mappingFor(key: string, appFiles: Record<string, Mapped>): Mapped | undefined {
  const [tree, file] = [key.slice(0, 3) as Tree, key.slice(4)]
  if (ACTION_FILES[key]) return ACTION_FILES[key]
  if (tree === 'web' && WEB_FILES[file]) return WEB_FILES[file] as Mapped
  if (tree === 'app' && appFiles[file]) return appFiles[file]
  return undefined
}

export function readActions(appFiles: Record<string, Mapped>, appNotRead: Record<string, string>) {
  const all: { key: string; tree: Tree; file: string }[] = []
  for (const tree of ['web', 'app'] as Tree[]) {
    const dirs = tree === 'web' ? ['app', 'components'] : ['app', 'components', 'lib']
    for (const d of dirs) for (const f of walk(path.join(ROOTS[tree], d))) all.push({ key: `${tree}:${path.relative(ROOTS[tree], f)}`, tree, file: path.relative(ROOTS[tree], f) })
  }
  const notRead = (key: string): string | undefined => ACTION_NOT_READ[key] ?? (key.startsWith('web:') ? WEB_NOT_CAPTURE[key.slice(4)] : appNotRead[key.slice(4)])
  const infos = new Map<string, FileInfo>()
  const holding: string[] = []
  for (const f of all) {
    const text = fs.readFileSync(path.join(ROOTS[f.tree], f.file), 'utf8')
    if (!/\bon[A-Z]\w*\s*=\s*\{/.test(text)) continue
    if (SCAN_ACTION.test(text)) holding.push(f.key)
    infos.set(f.key, load(f.tree, f.file))
  }
  const unmapped = holding.filter((k) => !mappingFor(k, appFiles) && !notRead(k))
  return { infos, holding, unmapped, notRead }
}

export interface ActionResult {
  rows: ActionRow[]
  counts: Record<string, number>
  doors: string[]
  views: number
  named: number
  unresolved: string[]
  skippedFiles: Record<string, string>
  filesRead: number
}

export function actionRows(appFiles: Record<string, Mapped>, appNotRead: Record<string, string>, opts: { strict?: boolean } = { strict: true }): ActionResult {
  const { infos, holding, unmapped, notRead } = readActions(appFiles, appNotRead)
  if (unmapped.length && opts.strict) throw new Error(`Files that handle a press and are neither mapped to a screen nor listed with a reason:\n  ${unmapped.join('\n  ')}`)
  // The scan's list must be covered too
  const inv = JSON.parse(fs.readFileSync(path.join(REPO, 'docs/blueprint/inventory.json'), 'utf8'))
  const sites: string[] = inv.items.filter((i: any) => i.kind === 'action-site').map((i: any) => i.path)
  const keyOf = (p: string) => (p.startsWith('survey-system/src/') ? `web:${p.slice('survey-system/src/'.length)}` : p.startsWith('mobile/') ? `app:${p.slice('mobile/'.length)}` : '')
  const unknown = sites.filter((p) => p.endsWith('.tsx') && keyOf(p) && !mappingFor(keyOf(p), appFiles) && !notRead(keyOf(p)))
  if (unknown.length && opts.strict) throw new Error(`The scan lists action sites the register does not read:\n  ${unknown.join('\n  ')}`)

  // Read every mapped file, and every unmapped-but-skipped file for the wiring it holds
  const pressesBy = new Map<string, Press[]>()
  const wiringTo = new Map<string, { key: string; prop: string; kind: Kind; does: string; pos: number; upProp?: string }[]>()
  for (const [key, info] of infos) {
    const { presses, wiring } = pressesIn(info)
    pressesBy.set(key, presses)
    for (const w of wiring) {
      const list = wiringTo.get(w.component) ?? []
      list.push({ key, ...w })
      wiringTo.set(w.component, list)
    }
  }
  // A press handed to the parent: look at what every parent wires to that prop (three levels up)
  const resolveProp = (component: string, prop: string, depth = 0): { kind: Kind; does: string; key: string; pos: number }[] => {
    if (depth > 5) return []
    const out: { kind: Kind; does: string; key: string; pos: number }[] = []
    for (const w of wiringTo.get(component) ?? []) {
      if (w.prop !== prop) continue
      if (w.kind === 'changes' || w.kind === 'chooses' || w.kind === 'door' || w.kind === 'view') out.push({ kind: w.kind, does: w.does, key: w.key, pos: w.pos })
      else if (w.kind === 'prop' && w.upProp) {
        const parent = enclosingComponentAt(infos.get(w.key)!, w.pos)
        out.push(...resolveProp(parent, w.upProp, depth + 1))
      }
    }
    return out
  }

  const usedWords = new Set<string>()
  const wordsFor = (key: string, p: Press, info: FileInfo): { label?: string; drop?: string } | undefined => {
    const hit = Object.keys(ACTION_WORDS).find((k) => k.startsWith(`${key}|`) && (p.does.includes(k.split('|')[1]) || (p.prop ?? '').includes(k.split('|')[1]) || p.tag === k.split('|')[1]))
    if (!hit) return undefined
    if (!info.text.includes(ACTION_WORDS[hit].check)) throw new Error(`"${ACTION_WORDS[hit].check}" is no longer in ${key}`)
    usedWords.add(hit)
    return ACTION_WORDS[hit]
  }
  const rows: ActionRow[] = []
  const counts: Record<string, number> = { changes: 0, chooses: 0, door: 0, view: 0 }
  const doors: string[] = []
  const unresolved: string[] = []
  const order: Record<string, number> = {}
  const seen = new Map<string, ActionRow>()
  let views = 0
  let named = 0
  let filesRead = 0
  const skippedFiles: Record<string, string> = {}
  for (const key of holding) if (notRead(key) && !mappingFor(key, appFiles)) skippedFiles[key] = notRead(key)!

  for (const [key, presses] of pressesBy) {
    const map = mappingFor(key, appFiles)
    if (!map) continue
    filesRead++
    const info = infos.get(key)!
    const cuts = (map.split ?? []).map((s) => ({ ...s, at: info.text.indexOf(s.marker) })).filter((c) => c.at >= 0)
    for (const p of presses) {
      const cut = cuts.filter((c) => c.at <= p.pos).pop()
      const screen = cut?.screen ?? map.screen
      if (screen === 'drop') continue
      const today = cut?.today ?? map.today ?? ''
      const where = `${p.tree === 'web' ? 'survey-system/src' : 'mobile'}/${p.file}:${p.line}`
      let kind = p.kind
      let does = p.does
      if (kind === 'prop' || (kind === 'changes' && !does)) {
        const ups = p.prop ? resolveProp(p.component, p.prop) : []
        const best = ups.find((u) => u.kind === 'changes') ?? ups.find((u) => u.kind === 'chooses') ?? ups.find((u) => u.kind === 'door') ?? ups[0]
        if (p.does === 'VIEWISH' && !ups.some((u) => u.kind === 'changes') && (ups.length > 0 || !isRealLabel(p.label) || VIEW_WORDS.test(p.label) || !/^on(Dismiss|Toggle)$/.test(p.prop ?? ''))) {
          counts.view++
          views++
          continue
        }
        if (best) {
          if (kind === 'prop') kind = best.kind
          does = best.does || does
        } else if (kind === 'prop' && INPUT_TAGS.test(p.component)) {
          continue // the inside of an input control: the input is already a row
        } else if (kind === 'prop') {
          // Nothing in the code read wires it: sort it by the name it is handed to
          const name = (p.prop ?? '').replace(/^\(\)\s*=>\s*/, '').replace(/\(.*$/, '').replace(/^on(?=[A-Z])/, '')
          const bare = name.charAt(0).toLowerCase() + name.slice(1)
          if (p.does !== 'VIEWISH' && (VIEW_PROP.test(`on${name.charAt(0).toUpperCase()}${name.slice(1)}`) || VIEW_CALLS.test(bare)) || (p.does !== 'VIEWISH' && /^(wall|type|press|click)$/.test(bare))) kind = 'view'
          else if (DOOR_CALLS.test(bare)) kind = 'door'
          else {
            kind = 'changes'
            does = `${p.prop} (handed to the screen that uses it; NOT PROVED)`
          }
        }
      }
      const rule = !isRealLabel(p.label) || p.label === 'Working...' ? wordsFor(key, { ...p, does: `${p.does} ${does}` }, info) : undefined
      if (rule?.drop) continue
      if (rule?.label) p.label = rule.label
      if (rule === undefined && /^\[(one button for each item|button with no words)/.test(p.label) && p.dynamicLabel) {
        named++ // named from data: the thing it stands for is already an input row
        continue
      }
      if (VIEW_WORDS.test(p.label) && !/\broute \/api|\btable \w+ \(|\bdone\(\)/.test(does)) kind = 'view'
      if (kind === 'chooses' && /^set(Asked|ConfirmAction|SendConfirm|PendingDrag|ConfirmRebuild|DeleteConfirm)\b/.test(does)) {
        kind = 'changes'
        does = 'asks the person to confirm, then acts'
      }
      counts[kind] = (counts[kind] ?? 0) + 1
      if (kind === 'door') {
        doors.push(`${screen} | ${p.label} | ${where}`)
        continue
      }
      if (kind === 'view') {
        views++
        continue
      }
      if (!p.label) {
        unresolved.push(`${where} <${p.tag} ${p.attr}> has no words and no icon; it ${kind}: ${does}`)
        continue
      }
      const sig = `${screen}|${p.label}|${kind}`
      const had = seen.get(sig)
      if (had) {
        had.source += `, ${where.replace(/^(survey-system\/src|mobile)\//, '')}`
        continue
      }
      const row: ActionRow = {
        stage: map.stage,
        screen,
        order: (order[screen] = (order[screen] ?? 0) + 1),
        group: today,
        label: p.label,
        unit: '',
        how: kind === 'changes' ? 'pressed' : 'pressed, a choice',
        required: 'no',
        cell: kind === 'changes' ? `changes or sends: ${does || 'the code it runs could not be named'}` : `sets ${does} on the screen; kept when the screen is saved (NOT PROVED)`,
        source: where,
        isNew: false,
      }
      seen.set(sig, row)
      rows.push(row)
    }
  }
  const specs = specRows()
  for (const r of specs.rows) rows.push({ ...r, order: (order[r.screen] = (order[r.screen] ?? 0) + 1) })
  doors.push(...specs.doors)
  // What each press changes, in plain words (standard v1.8.1). The words are
  // kept in action-means.json, one entry per press, each written after the
  // press was followed through the code to the record it saves, the message it
  // sends or the choice it sets. `check` is a piece of the source file that
  // must still be there: when the code moves, the script stops instead of
  // repeating words that may no longer be true. A press with no entry says
  // NOT PROVED and what would prove it.
  const means: Record<string, Meaning> = JSON.parse(fs.readFileSync(path.join(__dirname, 'action-means.json'), 'utf8'))
  const usedMeans = new Set<string>()
  const kept: ActionRow[] = []
  const unworded: string[] = []
  let gives = 0
  for (const row of rows) {
    const key = `${row.screen}|${row.label}|${row.how}|${row.source.split(',')[0].replace(/:\d+$/, '')}`
    const m = means[key]
    if (!m) {
      unworded.push(key)
      row.cell = `NOT PROVED: what this press changes has not been followed through the code. Reading ${row.source.split(',')[0]} from the press to what it saves or sends would prove it`
      kept.push(row)
      continue
    }
    usedMeans.add(key)
    const first = row.source.split(',')[0].replace(/:\d+$/, '')
    const text = fs.readFileSync(path.join(REPO, first), 'utf8')
    if (!text.includes(m.check)) throw new Error(`action-means.json: "${m.check}" is no longer in ${first}; read the press "${row.label}" again and rewrite its entry`)
    if (m.is === 'door') {
      counts.door++
      counts.changes--
      doors.push(`${row.screen} | ${row.label} | ${row.source}`)
      continue
    }
    if (m.is === 'view') {
      counts.view++
      counts.changes--
      views++
      continue
    }
    if (m.is === 'gives') gives++
    const lead = { change: 'changes', send: 'sends', choice: 'sets a choice', gives: 'changes nothing, gives the person something' }[m.is]
    row.cell = m.proved ? `${lead}: ${m.means}` : `NOT PROVED: ${m.means}. What would prove it: ${m.wouldProve}`
    kept.push(row)
  }
  rows.length = 0
  rows.push(...kept)
  const order2: Record<string, number> = {}
  for (const r of rows) r.order = order2[r.screen] = (order2[r.screen] ?? 0) + 1
  const idleMeans = Object.keys(means).filter((k) => !usedMeans.has(k))
  if (idleMeans.length && opts.strict) throw new Error(`action-means.json has entries for presses that are no longer read (the label or screen has changed): ${idleMeans.join('; ')}`)
  const idleWords = Object.keys(ACTION_WORDS).filter((k) => !usedWords.has(k))
  if (idleWords.length && opts.strict) throw new Error(`Rules that matched no press (the code has moved): ${idleWords.join('; ')}`)
  if (unresolved.length && opts.strict) throw new Error(`Presses that could be sorted into no class:\n  ${unresolved.join('\n  ')}`)
  return { rows, counts, doors, views, named, unresolved, skippedFiles, filesRead, unworded, gives }
}

type Meaning = { means: string; is: 'change' | 'send' | 'choice' | 'gives' | 'view' | 'door'; proved: boolean; wouldProve?: string; check: string; evidence: string }

const VIEW_WORDS = /^(Cancel|Close\b.*|Back|Back to .*|Edit|Expand All|Collapse All|More|More for .*|More about.*|Show fewer.*|Retry|Try again|Refresh|Re-check|Done|Done with .*|Next room|Next: .*|Keep them|Stay signed in|Something else|Previous week|Next week|Try next week|No customer email.*|Wall details|Rename, change floor.*|Measure the room|Continue|Reset|Discard|Search jobs|Grand Total.*)$/
const isRealLabel = (l: string) => !!l && !l.startsWith('[') && !/^\(its name\)/.test(l)

// ---------------------------------------------------------------------------
// Presses whose words are not written where the press is. Key:
// "<tree>:<file>|<a piece of what the press calls, or its tag>". `check` must
// still be in the file.
// ---------------------------------------------------------------------------
const ACTION_WORDS: Record<string, { label?: string; drop?: string; check: string }> = {
  'web:app/admin/costing/page.tsx|updateField': { label: 'Active (the switch at the end of each priced line)', check: '{/* Active toggle */}' },
  'web:app/calendar/page.tsx|handleSurveyorToggle': { label: '[one button for each surveyor: show or hide their bookings]', check: 'handleSurveyorToggle(s.id)' },
  'web:app/survey/[projectId]/report/page.tsx|regenerateSection': { label: '[the rewrite button on a section: writes that section again]', check: 'onClick={onRegenerate}' },
  'web:components/EnquiryDrawer.tsx|linkExistingCustomer': { label: '[an existing customer the search found: press to use them]', check: 'linkExistingCustomer(c)' },
  'web:components/EnquiryDrawer.tsx|updateEnquiryStatus': { label: 'Status [one button each: New / Awaiting payment / Booked / Surveyed / Sent / Won / Handed over / On hold / Lost]', check: 'handleStatusChange(status)' },
  'web:components/EnquiryDrawer.tsx|logEnquiryActivity': { label: 'Priority [one button each: Low / Medium / High / Urgent]', check: 'handlePriorityChange(priority)' },
  'web:components/EnquiryDrawer.tsx|assignEnquiry': { label: 'Assigned to [one button for each member of staff]', check: 'handleAssignment(member.id)' },
  'web:components/admin/PricingSaveConfirm.tsx|updateCostingLineTemplateBatch': { label: '[the confirm button: "Save N changes"]', check: 'onClick={onConfirm}' },
  'app:components/room/RoomSheets.tsx|add(name)': { label: '[one button for each suggested room name: adds that room]', check: 'void add(name)' },
  'web:components/search/SearchPanel.tsx|saveRecent': { drop: 'a search result: a door to that job', check: 'href={item.href}' },
  'web:app/settings/notifications/page.tsx|togglePref': { label: '[a switch for each kind of event, one for in-app and one for email]', check: "'in_app_enabled'" },
  'web:components/job/JobView.tsx|onAction': { drop: 'drawn from the list of job actions in lib/job-page-rules.ts, which is read instead', check: 'action.label' },
  'web:components/review/Issues.tsx|onFix': { drop: 'drawn from the list of things worth fixing in lib/job-review.ts, which is read instead', check: 'action.label' },
  'web:components/today/TaskCard.tsx|onAction': { drop: 'drawn from the list of Today actions in components/today/actions.ts, which is read instead', check: 'onAction(task, primary)' },
  'web:components/today/TaskCard.tsx|onClick': { drop: 'drawn from the list of Today actions in components/today/actions.ts, which is read instead', check: 'onAction(task, primary)' },
  'web:components/today/TaskMenu.tsx|onAction': { drop: 'drawn from the list of Today actions in components/today/actions.ts, which is read instead', check: 'onAction(a)' },
  'app:app/survey/[id]/photo/[photoId].tsx|setColour': { label: '[pen colour, one button for each colour]', check: 'accessibilityRole="radio"' },
  'app:components/survey/SyncStatus.tsx|syncNow': { label: '[the waiting-to-send pill: press to send now]', check: 'void syncNow()' },
  'app:components/meter/MeterCamera.tsx|PressableScale': { drop: 'the pill control itself; each use of it is read', check: 'function ScrimPill(' },
}

// Lists of actions written as data: { kind: '...', label: '...' }. A kind of
// "link" or "call" is a door; every other kind is an action.
const ACTION_SPECS: { key: string; screen: string; stage: string; today: string }[] = [
  { key: 'web:components/today/actions.ts', screen: 'W01 Today', stage: 'Office', today: 'A job card and its menu' },
  { key: 'web:lib/job-page-rules.ts', screen: 'W04 Job page', stage: 'Office', today: 'The job page\'s one next action' },
  { key: 'web:lib/job-review-rules.ts', screen: 'W05 Review and send', stage: 'Office', today: 'Worth adding before you send' },
]
function specRows(): { rows: Omit<ActionRow, 'order'>[]; doors: string[] } {
  const rows: Omit<ActionRow, 'order'>[] = []
  const doors: string[] = []
  for (const spec of ACTION_SPECS) {
    const file = spec.key.slice(4)
    const full = path.join(ROOTS.web, file)
    if (!fs.existsSync(full)) throw new Error(`The action list ${file} no longer exists`)
    const text = fs.readFileSync(full, 'utf8')
    const sf = ts.createSourceFile(full, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS)
    const seen = new Set<string>()
    const visit = (n: ts.Node) => {
      if (ts.isObjectLiteralExpression(n)) {
        const get = (k: string) => n.properties.find((x): x is ts.PropertyAssignment => ts.isPropertyAssignment(x) && x.name.getText() === k)?.initializer
        const kind = get('kind')
        const label = get('label')
        if (kind && label && ts.isStringLiteral(kind)) {
          const words = wordsOfExpr(label).replace(new RegExp(DYN, 'g'), '(its name)')
          const line = sf.getLineAndCharacterOfPosition(n.getStart()).line + 1
          if (kind.text === 'link' || kind.text === 'call') doors.push(`${spec.screen} | ${words} | survey-system/src/${file}:${line}`)
          else if (isWords(words) && !seen.has(words)) {
            seen.add(words)
            rows.push({ stage: spec.stage, screen: spec.screen, group: spec.today, label: words, unit: '', how: 'pressed', required: 'no', cell: `changes or sends: the "${kind.text}" action (its code is in the screen that draws the button)`, source: `survey-system/src/${file}:${line}`, isNew: false })
          }
        }
      }
      ts.forEachChild(n, visit)
    }
    visit(sf)
    if (!rows.some((r) => r.source.includes(file)) && !doors.some((d) => d.includes(file))) throw new Error(`No action read from the list in ${file}`)
  }
  return { rows, doors }
}

function enclosingComponentAt(info: FileInfo, pos: number): string {
  let found = ''
  const visit = (n: ts.Node) => {
    if (n.getStart() <= pos && pos < n.getEnd()) {
      if ((ts.isFunctionDeclaration(n) && n.name && /^[A-Z]/.test(n.name.text)) || (ts.isVariableDeclaration(n) && /^[A-Z]/.test(n.name.getText()))) found = ts.isFunctionDeclaration(n) ? n.name!.text : n.name.getText()
      ts.forEachChild(n, visit)
    }
  }
  visit(info.sf)
  return found
}

if (require.main === module) {
  const { APP_FILES, APP_NOT_READ } = require('./app-files')
  const loose = process.argv.includes('--loose')
  const { infos, holding, unmapped } = readActions(APP_FILES, APP_NOT_READ)
  console.log(`files with handlers ${infos.size}; files the scan's pattern matches ${holding.length}; unmapped ${unmapped.length}`)
  if (unmapped.length) console.log(unmapped.join('\n'))
  const r = actionRows(APP_FILES, APP_NOT_READ, { strict: !loose })
  if (process.argv.includes('--all')) for (const row of r.rows) console.log([row.screen, row.group, row.label, row.how, row.cell.slice(0, 90), row.source].join(' | '))
  console.log(`\nrows ${r.rows.length}; presses: changes ${r.counts.changes}, chooses ${r.counts.chooses}, doors ${r.counts.door}, view only ${r.counts.view}; files read ${r.filesRead}; files not read ${Object.keys(r.skippedFiles).length}`)
  if (r.unresolved.length) console.log(`\nunresolved ${r.unresolved.length}:\n${r.unresolved.join('\n')}`)
}
