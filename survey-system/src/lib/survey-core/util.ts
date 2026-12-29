// Plain-JSON helpers. No structuredClone / node globals (must run in React Native).

export function clone<T>(value: T): T {
  if (Array.isArray(value)) return (value as unknown[]).map((v) => clone(v)) as unknown as T
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(value)) out[k] = clone(v)
    return out as T
  }
  return value
}

/** Stable JSON used as an equality signature (key order independent, undefined = absent). */
export function stable(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stable).join(',')}]`
  if (value && typeof value === 'object') {
    const o = value as Record<string, unknown>
    return `{${Object.keys(o)
      .filter((k) => o[k] !== undefined)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${stable(o[k])}`)
      .join(',')}}`
  }
  return value === undefined ? 'undefined' : JSON.stringify(value)
}

/** Has something the mapping could price: non-zero, non-empty, true. */
export function hasContent(value: unknown): boolean {
  if (value === undefined || value === null || value === false || value === 0 || value === '') return false
  return !Array.isArray(value) || value.length > 0
}

export function findNonFinite(value: unknown, path = 'capture'): string[] {
  if (typeof value === 'number') return Number.isFinite(value) ? [] : [path]
  if (Array.isArray(value)) return value.flatMap((v, i) => findNonFinite(v, `${path}[${i}]`))
  if (value && typeof value === 'object') {
    return Object.entries(value).flatMap(([k, v]) => findNonFinite(v, `${path}.${k}`))
  }
  return []
}

/** showWhen-style match: an array means "any of"; an unanswered yes/no counts as no. */
export function matches(value: unknown, equals: unknown): boolean {
  const options = Array.isArray(equals) ? equals : [equals]
  return options.some((o) => value === o || (o === false && value === undefined))
}

export const round4 = (n: number) => Math.round(n * 1e4) / 1e4
