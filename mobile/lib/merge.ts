import { stable } from './util'

type Obj = Record<string, unknown>

const isObject = (v: unknown): v is Obj => !!v && typeof v === 'object' && !Array.isArray(v)

const isIdList = (v: unknown): v is Obj[] =>
  Array.isArray(v) && v.every((e) => isObject(e) && typeof e.id === 'string')

/**
 * Three-way merge. Only one side changed: that side (a removal included). Both
 * changed: objects merge by key, id lists by id, anything else takes local; an
 * edit beats a delete. `undefined` and absent are the same thing.
 */
export function merge3<T>(base: T | undefined, local: T, server: T): T {
  return merge(base, local, server) as T
}

/**
 * "From what you said" belongs to the value it was accepted with. Value and source
 * merge separately, so one side's mark must not land on the other side's number.
 */
function dropStaleAi(out: Obj, local: Obj, server: Obj): Obj {
  if (out.source === 'ai') {
    const from = local.source === 'ai' ? local : server
    if (stable(from.value) !== stable(out.value)) delete out.source
  } else if (isObject(out.source) && isObject(out.values)) {
    const source = { ...out.source }
    for (const field of Object.keys(source).filter((f) => source[f] === 'ai')) {
      const from = (local.source as Obj | undefined)?.[field] === 'ai' ? local : server
      if (stable((from.values as Obj | undefined)?.[field]) !== stable(out.values[field])) source[field] = 'surveyor'
    }
    return { ...out, source }
  }
  return out
}

function merge(base: unknown, local: unknown, server: unknown): unknown {
  const b = stable(base)
  const l = stable(local)
  const s = stable(server)
  if (l === b) return server
  if (s === b || l === s) return local
  if (local === undefined) return server
  if (server === undefined) return local

  if (isObject(local) && isObject(server)) {
    const from = isObject(base) ? base : {}
    const out: Obj = {}
    for (const key of new Set([...Object.keys(server), ...Object.keys(local)])) {
      const value = merge(from[key], local[key], server[key])
      if (value !== undefined) out[key] = value
    }
    return dropStaleAi(out, local, server)
  }

  if (isIdList(local) && isIdList(server) && (base === undefined || isIdList(base))) {
    const byId = (list: Obj[]) => new Map(list.map((e) => [e.id as string, e]))
    const [bm, lm, sm] = [byId((base ?? []) as Obj[]), byId(local), byId(server)]
    return [...new Set([...sm.keys(), ...lm.keys()])]
      .map((id) => merge(bm.get(id), lm.get(id), sm.get(id)))
      .filter((e) => e !== undefined)
  }
  return local
}
