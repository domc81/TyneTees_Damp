/**
 * survey-core coverage harness: every non-deprecated key of the legacy wizard
 * interfaces must be bound exactly once by the catalogue.
 *
 *   npx tsx scripts/core/coverage.ts [--only damp,condensation] [--drop iface.field] [--dup iface.field]
 *
 * Expected keys and union members are read from the TypeScript source, never
 * from the catalogue. Unless --drop/--dup is given, must-fail controls also run.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import ts from 'typescript'
import {
  CATALOGUE,
  DISCRIMINATORS,
  FINDINGS,
  allBindings,
  type Binding,
  type IfaceId,
} from '../../src/lib/survey-core/catalogue'

const TYPES_FILE = resolve(__dirname, '../../src/types/survey-wizard.types.ts')

const INTERFACES: Record<IfaceId, string> = {
  damp: 'DampRoomData',
  condensation: 'CondensationRoomData',
  timber_decay: 'TimberRoomData',
  woodworm: 'WoodwormRoomData',
  piv: 'CondensationPIV',
  additional: 'AdditionalWorks',
}

interface Key {
  deprecated: boolean
  union: string[] | null // string-literal union members (element type for arrays)
}

const source = ts.createSourceFile(
  TYPES_FILE,
  readFileSync(TYPES_FILE, 'utf8'),
  ts.ScriptTarget.Latest,
  true
)

const aliases = new Map<string, ts.TypeNode>()
const interfaces = new Map<string, ts.InterfaceDeclaration>()
source.forEachChild((node) => {
  if (ts.isTypeAliasDeclaration(node)) aliases.set(node.name.text, node.type)
  if (ts.isInterfaceDeclaration(node)) interfaces.set(node.name.text, node)
})

function literalUnion(type: ts.TypeNode): string[] | null {
  if (ts.isArrayTypeNode(type)) return literalUnion(type.elementType)
  if (ts.isUnionTypeNode(type)) {
    const members: string[] = []
    for (const part of type.types) {
      const isNull = ts.isLiteralTypeNode(part) && part.literal.kind === ts.SyntaxKind.NullKeyword
      if (isNull || part.kind === ts.SyntaxKind.UndefinedKeyword) continue
      const inner = literalUnion(part)
      if (!inner) return null
      members.push(...inner)
    }
    return members.length ? members : null
  }
  if (ts.isLiteralTypeNode(type) && ts.isStringLiteral(type.literal)) return [type.literal.text]
  if (ts.isTypeReferenceNode(type) && ts.isIdentifier(type.typeName)) {
    const target = aliases.get(type.typeName.text)
    return target ? literalUnion(target) : null
  }
  return null
}

function readKeys(name: string): Map<string, Key> {
  const declaration = interfaces.get(name)
  if (!declaration) throw new Error(`Interface ${name} not found in ${TYPES_FILE}`)
  const keys = new Map<string, Key>()
  for (const member of declaration.members) {
    if (!ts.isPropertySignature(member) || !member.type) continue
    const field = member.name.getText(source)
    const deprecated = ts.getJSDocDeprecatedTag(member) !== undefined
    const seen = keys.get(field)
    // Duplicate declarations collapse to one key; live if any copy is live.
    if (seen && !seen.deprecated) continue
    keys.set(field, { deprecated, union: literalUnion(member.type) })
  }
  return keys
}

const ALL_IFACES = Object.keys(INTERFACES) as IfaceId[]
const expected = new Map(ALL_IFACES.map((i) => [i, readKeys(INTERFACES[i])]))

function split(binding: string): [IfaceId, string] {
  const dot = binding.indexOf('.')
  return [binding.slice(0, dot) as IfaceId, binding.slice(dot + 1)]
}

interface Problem {
  type: 'unbound' | 'double-bound' | 'bad-binding' | 'option'
  iface: IfaceId
  message: string
}

/** Offered option values (incl. unsupported / none) for every choice-like field. */
function declaredOptions(): { binding: string; values: string[] }[] {
  const out: { binding: string; values: string[] }[] = []
  const values = (o?: { value: string }[]) => (o ?? []).map((x) => x.value)
  for (const item of CATALOGUE) {
    for (const f of item.fields) {
      if (f.kind !== 'choice') continue
      out.push({
        binding: `${f.iface ?? item.iface}.${f.field}`,
        values: [...values(f.options), ...values(f.unsupportedOptions)],
      })
    }
  }
  for (const [issue, fields] of Object.entries(FINDINGS)) {
    for (const f of fields) {
      if (f.kind !== 'choice' && f.kind !== 'multi') continue
      out.push({
        binding: `${issue}.${f.field}`,
        values: [...values(f.options), ...values(f.unsupportedOptions)],
      })
    }
  }
  for (const d of DISCRIMINATORS) {
    out.push({
      binding: `${d.iface}.${d.field}`,
      values: [...values(d.options), ...(d.none !== undefined ? [d.none] : [])],
    })
  }
  return out
}

function evaluate(bindings: Binding[], selected: IfaceId[]): Problem[] {
  const problems: Problem[] = []
  const counts = new Map<string, string[]>()
  for (const b of bindings) counts.set(b.binding, [...(counts.get(b.binding) ?? []), b.via])

  for (const iface of selected) {
    expected.get(iface)!.forEach((key, field) => {
      if (!key.deprecated && !counts.has(`${iface}.${field}`)) {
        problems.push({ type: 'unbound', iface, message: `${iface}.${field}` })
      }
    })
  }
  counts.forEach((vias, binding) => {
    const [iface, field] = split(binding)
    if (!expected.has(iface)) {
      problems.push({ type: 'bad-binding', iface, message: `${binding} (unknown interface) via ${vias.join(', ')}` })
      return
    }
    if (!selected.includes(iface)) return
    const key = expected.get(iface)!.get(field)
    if (!key || key.deprecated) {
      const why = key ? 'deprecated' : 'non-existent'
      problems.push({ type: 'bad-binding', iface, message: `${binding} (${why}) via ${vias.join(', ')}` })
    } else if (vias.length > 1) {
      problems.push({ type: 'double-bound', iface, message: `${binding} via ${vias.join(', ')}` })
    }
  })
  for (const { binding, values } of declaredOptions()) {
    const [iface, field] = split(binding)
    if (!selected.includes(iface)) continue
    const union = expected.get(iface)?.get(field)?.union
    if (!union) continue
    for (const member of union) {
      if (!values.includes(member)) {
        problems.push({ type: 'option', iface, message: `${binding}: union member '${member}' not offered` })
      }
    }
    for (const value of values) {
      if (!union.includes(value)) {
        problems.push({ type: 'option', iface, message: `${binding}: option '${value}' not in the TS union` })
      }
    }
  }
  return problems
}

const drop = (all: Binding[], name: string) => all.filter((b) => b.binding !== name)
const dup = (all: Binding[], name: string) => [...all, ...all.filter((b) => b.binding === name).slice(0, 1)]

function main(): number {
  const args = process.argv.slice(2)
  let selected = ALL_IFACES
  let bindings = allBindings()
  let mutated = false

  for (let i = 0; i < args.length; i += 2) {
    const flag = args[i]
    const value = args[i + 1]
    if (!value || !['--only', '--drop', '--dup'].includes(flag)) {
      console.error(`Bad argument: ${flag}`)
      return 2
    }
    if (flag === '--only') {
      selected = value.split(',') as IfaceId[]
      const unknown = selected.filter((s) => !ALL_IFACES.includes(s))
      if (unknown.length) {
        console.error(`Unknown interface(s): ${unknown.join(', ')}`)
        return 2
      }
    } else {
      if (!bindings.some((b) => b.binding === value)) {
        console.error(`No such binding to ${flag.slice(2)}: ${value}`)
        return 2
      }
      bindings = flag === '--drop' ? drop(bindings, value) : dup(bindings, value)
      mutated = true
    }
  }

  const problems = evaluate(bindings, selected)
  const count = (type: Problem['type'], iface?: IfaceId) =>
    problems.filter((p) => p.type === type && (!iface || p.iface === iface)).length

  console.table(
    selected.map((iface) => {
      const keys = Array.from(expected.get(iface)!.values())
      const live = keys.filter((k) => !k.deprecated).length
      return {
        interface: INTERFACES[iface],
        live,
        deprecated: keys.length - live,
        unbound: count('unbound', iface),
        'double-bound': count('double-bound', iface),
        'bad-binding': count('bad-binding', iface),
        option: count('option', iface),
      }
    })
  )
  for (const p of problems) console.log(`FAIL ${p.type}: ${p.message}`)
  console.log(
    `unbound: ${count('unbound')}, double-bound: ${count('double-bound')}, ` +
      `bad-binding: ${count('bad-binding')}, option: ${count('option')}`
  )

  let failed = problems.length > 0

  if (!mutated) {
    // Must-fail controls on a binding that is currently bound exactly once.
    const all = allBindings()
    const target = all.find((b) => {
      const [iface, field] = split(b.binding)
      return (
        selected.includes(iface) &&
        expected.get(iface)!.get(field)?.deprecated === false &&
        all.filter((x) => x.binding === b.binding).length === 1
      )
    })?.binding
    const controls = [
      { name: 'drop', type: 'unbound', run: drop },
      { name: 'dup', type: 'double-bound', run: dup },
    ]
    for (const control of controls) {
      const caught =
        target !== undefined &&
        evaluate(control.run(all, target), selected).some(
          (p) => p.type === control.type && p.message.startsWith(target)
        )
      console.log(`control ${control.name} ${target ?? '(no binding)'}: ${caught ? 'caught' : 'NOT CAUGHT'}`)
      if (!caught) failed = true
    }
  }

  console.log(failed ? 'COVERAGE FAIL' : 'COVERAGE PASS')
  return failed ? 1 : 0
}

process.exit(main())
