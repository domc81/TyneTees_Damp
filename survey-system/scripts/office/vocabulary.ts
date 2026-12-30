// Staff screens call the pipeline object a "job". This walks every string and JSX text under
// src/ and fails on "lead" or "enquiry" unless vocabulary-allowlist.json says why it stays.
// Run: npx tsx scripts/office/vocabulary.ts

import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { join, relative } from 'node:path'
import ts from 'typescript'

const WORDS = /\b(enquir(y|ies)|leads?)\b/i
const QUERY_METHODS = new Set(['from', 'select', 'eq', 'neq', 'in', 'is', 'order', 'or', 'filter', 'match'])

type Hit = { file: string; line: number; text: string }
type Allowed = { file: string; text: string; reason: string }

/** Why a string is not screen text, judged from its syntax alone. Null means it may be seen. */
function ignoredAs(node: ts.Node, text: string): string | null {
  const parent = node.parent
  if (ts.isImportDeclaration(parent) || ts.isExportDeclaration(parent) || ts.isExternalModuleReference(parent)) return 'import path'
  if (ts.isCallExpression(parent) && parent.expression.kind === ts.SyntaxKind.ImportKeyword) return 'import path'
  if ((ts.isPropertyAssignment(parent) || ts.isPropertySignature(parent)) && parent.name === node) return 'property key'
  if (ts.isElementAccessExpression(parent) && parent.argumentExpression === node) return 'property key'
  if (ts.isLiteralTypeNode(parent)) return 'type position'

  const spaced = /\s/.test(text.trim())
  if (!spaced && /[/?=]/.test(text)) return 'URL or path'
  if (ts.isCallExpression(parent) && ts.isPropertyAccessExpression(parent.expression)) {
    const { expression, name } = parent.expression
    if (ts.isIdentifier(expression) && expression.text === 'console') return 'console log'
    if (QUERY_METHODS.has(name.text) && (!spaced || name.text === 'select')) return 'database query'
  }
  if (/enquir\w*(![\w]+)?\s?\(\s*(\*|\w+\s*[,)])/.test(text)) return 'database query'
  if (!spaced) {
    if (ts.isCaseClause(parent)) return 'compared slug'
    if (ts.isBinaryExpression(parent)) {
      const op = parent.operatorToken.kind
      if (op === ts.SyntaxKind.EqualsEqualsEqualsToken || op === ts.SyntaxKind.ExclamationEqualsEqualsToken) return 'compared slug'
    }
  }
  return null
}

export function scan(file: string, source: string, ignored: Record<string, number> = {}): Hit[] {
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS)
  const hits: Hit[] = []
  const visit = (node: ts.Node) => {
    if (
      ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node) || ts.isJsxText(node) ||
      ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)
    ) {
      const text = node.text.replace(/\s+/g, ' ').trim()
      if (WORDS.test(text)) {
        // A template part is judged by where the whole template sits.
        const whole = ts.isTemplateHead(node) ? node.parent : ts.isTemplateMiddle(node) || ts.isTemplateTail(node) ? node.parent.parent : node
        const why = ts.isJsxText(node) ? null : ignoredAs(whole, node.text)
        if (why) ignored[why] = (ignored[why] ?? 0) + 1
        else hits.push({ file, line: tree.getLineAndCharacterOfPosition(node.getStart()).line + 1, text })
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(tree)
  return hits
}

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return sources(path)
    return /\.tsx?$/.test(entry.name) ? [path] : []
  })
}

// Must-fail control: if the scanner stops seeing these, a clean run means nothing.
const control = scan('control.tsx', `
  const a = <button>New Lead</button>
  toast.success('New Lead created')
  const b = <input aria-label="New Lead" />
  db.from('enquiries').select('id, enquiries(id)')
`)
assert.deepEqual(control.map((h) => h.line), [2, 3, 4], 'control: JSX, toast and aria-label must all be caught')
assert.throws(() => assert.equal(control.length, 0), 'control: a wrong expectation must fail')

const root = join(__dirname, '..', '..')
const allowed: Allowed[] = JSON.parse(readFileSync(join(__dirname, 'vocabulary-allowlist.json'), 'utf8'))
const ignored: Record<string, number> = {}
const hits = sources(join(root, 'src')).flatMap((path) => scan(relative(root, path), readFileSync(path, 'utf8'), ignored))

const matches = (a: Allowed, h: Hit) => a.file === h.file && a.text === h.text
const unlisted = hits.filter((h) => !allowed.some((a) => matches(a, h)))
const stale = allowed.filter((a) => !a.reason || !hits.some((h) => matches(a, h)))

for (const [why, count] of Object.entries(ignored).sort()) console.log(`ignored, ${why}: ${count}`)
console.log(`allowlisted: ${hits.length - unlisted.length}`)
for (const h of unlisted) console.log(`UNLISTED ${h.file}:${h.line}  ${JSON.stringify(h.text)}`)
for (const a of stale) console.log(`STALE (no match or no reason) ${a.file}  ${JSON.stringify(a.text)}`)
console.log(unlisted.length || stale.length ? `FAIL: ${unlisted.length} unlisted, ${stale.length} stale` : 'PASS')
process.exit(unlisted.length || stale.length ? 1 : 0)
