// Colours, type sizes and spring settings belong in theme/, so a change lands everywhere.
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const root = join(__dirname, '..')

const BANNED = {
  'hex colour': /#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})\b/i,
  'rgb colour': /\brgba?\(/,
  'font size': /\bfontSize:\s*[\d.]/,
  'spring setting': /\b(?:stiffness|damping)\s*:/,
}

const offences = (source: string) =>
  Object.entries(BANNED)
    .filter(([, pattern]) => pattern.test(source))
    .map(([name]) => name)

const sources = (dir: string): string[] =>
  readdirSync(join(root, dir), { withFileTypes: true }).flatMap((e) => {
    const path = join(dir, e.name)
    if (e.isDirectory()) return sources(path)
    return /\.tsx?$/.test(e.name) ? [path] : []
  })

it('catches each kind of literal', () => {
  const control = "{ color: '#0C8CE9', borderColor: 'rgba(0,0,0,0.1)', fontSize: 17, damping: 26 }"
  expect(offences(control)).toEqual(Object.keys(BANNED))
})

it('has no design literals outside theme/', () => {
  const files = [...sources('app'), ...sources('components')]
  expect(files.length).toBeGreaterThan(30)
  const found = files.flatMap((file) =>
    offences(readFileSync(join(root, file), 'utf8')).map((what) => `${file}: ${what}`)
  )
  expect(found).toEqual([])
})
