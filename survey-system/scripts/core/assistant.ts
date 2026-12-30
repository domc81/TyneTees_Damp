/**
 * The model call's failure handling, with a fake fetch.
 *   npx tsx scripts/core/assistant.ts
 */
import assert from 'node:assert/strict'
import { z } from 'zod'
import { askModel } from '../../src/lib/mobile-assistant'

process.env.OPENROUTER_API_KEY = 'test'
delete process.env.NEXT_PUBLIC_SUPABASE_URL
console.error = () => {}

const schema = z.object({ value: z.number() })
const recorded: any[] = []
const ask = (fetchImpl: any) =>
  askModel(
    { system: 's', content: 'c', maxTokens: 10, feature: 'mobile-extract', schema },
    { fetchImpl, timeoutMs: 50, record: (e) => recorded.push(e) }
  )
const reply = (content: string, status = 200) => async () =>
  new Response(JSON.stringify({ choices: [{ message: { content } }], usage: { prompt_tokens: 1, cost: 0.01 } }), { status })
const hang = (signal: AbortSignal) =>
  new Promise<never>((_, fail) => {
    const keep = setTimeout(() => {}, 5000)
    signal.addEventListener('abort', () => {
      clearTimeout(keep)
      fail(Object.assign(new Error('aborted'), { name: 'AbortError' }))
    })
  })

const failures: [string, any][] = [
  ['timeout waiting for headers', (_: string, init: RequestInit) => hang(init.signal!)],
  ['timeout reading the body', async (_: string, init: RequestInit) => ({ status: 200, text: () => hang(init.signal!) })],
  ['404 guardrail', reply('No endpoints available matching your guardrail restrictions', 404)],
  ['402 out of credit', reply('', 402)],
  ['network error', async () => { throw new TypeError('fetch failed') }],
  ['body not JSON', async () => new Response('<html>', { status: 200 })],
  ['malformed reply', reply('{"value": ')],
  ['wrong shape', reply('{"value":"twelve"}')],
  ['no choices', async () => new Response('{}', { status: 200 })],
]

async function main() {
  let failed = 0
  const test = async (name: string, run: () => Promise<void>) => {
    try {
      await run()
      console.log(`PASS ${name}`)
    } catch (err) {
      failed++
      console.log(`FAIL ${name}\n  ${err instanceof Error ? err.message : err}`)
    }
  }
  for (const [name, fake] of failures) {
    await test(`${name} -> 503 assistant_unavailable`, () =>
      assert.rejects(ask(fake), (err: any) => err.status === 503 && err.extra.code === 'assistant_unavailable')
    )
  }
  await test('a fenced reply with words around it is read, and usage recorded', async () => {
    recorded.length = 0
    assert.deepEqual(await ask(reply('Here:\n```json\n{"value": 3}\n```')), { value: 3 })
    assert.equal(recorded[0].source, 'api/mobile/extract')
    assert.equal(recorded[0].amount, 0.01)
  })
  await test('a malformed reply is still recorded', async () => {
    recorded.length = 0
    await assert.rejects(ask(reply('nope')))
    assert.equal(recorded.length, 1)
  })
  console.log(failed ? `${failed} failed` : 'all passed')
  if (failed) process.exit(1)
}
void main()
