/**
 * Global search: pure rules, palette states, and the SQL function.   npx tsx scripts/office/search.ts
 * The SQL part creates the function inside a transaction that is rolled back.
 */
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import * as React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { addRecent, cleanQuery, highlight, toSearchResult, type SearchRow } from '../../src/lib/job-search'
import type { SearchView } from '../../src/components/search/SearchPanel'

const row: SearchRow = {
  enquiry_id: 'e1', enquiry_number: 'CF-DAMP-2026-0001', status: 'survey_complete', client_name: 'Ann Example',
  address: '1 High Street', city: 'Newcastle', postcode: 'NE1 1AA', survey_id: 's1', project_number: 'TT-2026-0001',
}

function pureRules() {
  assert.deepEqual(toSearchResult(row, 'office'), {
    enquiry_id: 'e1', survey_id: 's1', title: 'Ann Example', detail: '1 High Street, Newcastle, NE1 1AA',
    job_number: 'TT-2026-0001', status_label: 'Surveyed', href: '/jobs/e1',
  })
  assert.equal(toSearchResult(row, 'admin').href, '/jobs/e1')
  assert.equal(toSearchResult(row, 'surveyor').href, '/surveys/s1')
  const bare = toSearchResult({ ...row, client_name: null, address: '', project_number: null, survey_id: null }, 'office')
  assert.deepEqual([bare.title, bare.detail, bare.job_number], ['No name', 'Newcastle, NE1 1AA', 'CF-DAMP-2026-0001'])
  assert.equal(cleanQuery(`  ${'a'.repeat(100)}\0 `).length, 80)
  assert.deepEqual(highlight('Ann Example', 'an ex'), [
    { text: 'An', match: true }, { text: 'n ', match: false }, { text: 'Ex', match: true }, { text: 'ample', match: false },
  ])
  assert.deepEqual(highlight('A.B', '.*'), [{ text: 'A.B', match: false }])
  const job = (id: string) => ({ id, title: id, detail: '', href: `/jobs/${id}` })
  const list = ['a', 'b', 'c', 'd', 'e', 'f', 'c'].reduce((l, id) => addRecent(l, job(id)), [] as ReturnType<typeof job>[])
  assert.deepEqual(list.map((j) => j.id), ['c', 'f', 'e', 'd', 'b'])
  console.log('PASS result shape, role links, query limits, highlight, recent list')
}

async function paletteStates() {
  ;(globalThis as { React?: typeof React }).React = React
  const { SearchPanel } = await import('../../src/components/search/SearchPanel')
  const noop = () => {}
  const render = (view: SearchView, active = 0) =>
    renderToStaticMarkup(
      React.createElement(SearchPanel, {
        query: 'ann', view, active, onQueryChange: noop, onKeyDown: noop, onActivate: noop,
        onOpen: noop, onRetry: noop, onClose: noop,
      })
    )
  const items = ['a', 'b'].map((id) => ({ id, title: 'Ann', detail: 'NE1', href: `/jobs/${id}`, status: 'Booked' }))
  const results = render({ kind: 'results', items }, 1)
  assert.match(results, /role="combobox"/)
  assert.match(results, /role="listbox"/)
  assert.match(results, /aria-expanded="true"/)
  assert.match(results, /aria-activedescendant="job-search-option-1"/)
  assert.equal(results.match(/role="option"/g)?.length, 2)
  assert.equal(results.match(/aria-selected="true"/g)?.length, 1)
  const hint = render({ kind: 'hint' })
  assert.match(hint, /Name, address, postcode or job number/)
  assert.match(hint, /aria-expanded="false"/)
  assert.doesNotMatch(hint, /aria-activedescendant/)
  assert.match(render({ kind: 'recent', items }), /Recently opened/)
  assert.match(render({ kind: 'none', query: 'xyz' }), /No jobs match &quot;xyz&quot;\./)
  assert.match(render({ kind: 'failed' }), /Try again/)
  assert.match(render({ kind: 'offline' }), /Search needs a connection\./)
  assert.match(render({ kind: 'loading' }), /Searching/)
  console.log('PASS palette states, one option active')
}

const psql = (sql: string) =>
  execFileSync(
    'docker',
    ['exec', '-i', 'supabase-db-y04kk0wwoswogw0oowcs04gw', 'psql', '-U', 'supabase_admin', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-At', '-q'],
    { input: sql, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] }
  ).trim()

function sqlFunction() {
  const root = join(__dirname, '../..')
  const migration = readFileSync(join(root, 'supabase/migrations/20261230000003_search_jobs.sql'), 'utf8')
  // The UX surveyor account. The address is never printed.
  const emails = readFileSync(join(homedir(), '.credentials/.ux-audit-credentials'), 'utf8')
    .match(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g) ?? []
  assert.ok(emails.length > 0, 'no account emails in the credentials file')
  const list = emails.map((e) => `'${e.toLowerCase()}'`).join(',')
  const surveyor = `(select id from user_profiles where role = 'surveyor' and lower(email) in (${list}) limit 1)`

  const found = (query: string, who = 'null') =>
    `(select coalesce(string_agg(project_number, ',' order by project_number), '') from search_jobs($q$${query}$q$, ${who}, 50))`
  const all = 'TT-2026-0037,TT-2026-0038,TT-2026-0039,TT-2026-0040,TT-2026-0041,TT-2026-0042,TT-2026-0043'
  const has = (query: string, job: string, who = 'null') => [`'${job}' = any(string_to_array(${found(query, who)}, ','))`, `${query} finds ${job}`]
  const only = (query: string, jobs: string) => [`${found(query)} = '${jobs}'`, `${query} gives ${jobs || 'nothing'}`]
  const checks = [
    only('zztest', all),
    only('Equivalence Cond', 'TT-2026-0040'),
    only('  cond   ZZTEST ', 'TT-2026-0040'),
    has('NE1 1AA', 'TT-2026-0040'),
    has('ne11aa', 'TT-2026-0040'),
    has('TT-2026-0040', 'TT-2026-0040'),
    has('tt20260040', 'TT-2026-0040'),
    has('0040', 'TT-2026-0040'),
    only('CF-DAMP-2026-0028', 'TT-2026-0038'),
    ...['%', '_', '%%', '__', '\\', '\\\\', "'; drop table x; --", 'qqzzxv nothing', 'z', '  ', '-- -', 'zztest qqzzxv'].map((q) => only(q, '')),
    [`(select rank from search_jobs('TT-2026-0040') limit 1) = 0`, 'exact job number ranks first'],
    [`(select count(*) from search_jobs('zztest', null, 2)) = 2`, 'limit applies'],
    [`${surveyor} is not null`, 'UX surveyor profile exists'],
    has('TT-2026-0038', 'TT-2026-0038'),
    [`${found('TT-2026-0038', surveyor)} = ''`, 'UX surveyor never gets TT-2026-0038'],
    [`position('TT-2026-0038' in ${found('zztest', surveyor)}) = 0`, 'UX surveyor never gets TT-2026-0038 by name'],
    [`not has_function_privilege('authenticated', 'search_jobs(text,uuid,int)', 'execute')`, 'authenticated cannot execute'],
    [`not has_function_privilege('anon', 'search_jobs(text,uuid,int)', 'execute')`, 'anon cannot execute'],
    [`has_function_privilege('service_role', 'search_jobs(text,uuid,int)', 'execute')`, 'service_role can execute'],
  ]
  const run = (list: string[][]) =>
    psql(
      `BEGIN;\n${migration}\n` +
        list.map(([sql, label]) => `do $do$ begin if (${sql}) is not true then raise exception 'FAILED: %', $l$${label}$l$; end if; end $do$;`).join('\n') +
        `\nselect 'surveyor sees ' || count(*) from search_jobs('zztest', ${surveyor}, 50);\nROLLBACK;`
    )

  const exists = () => psql(`select count(*) from pg_proc where proname = 'search_jobs'`)
  const before = exists()
  console.log(run(checks))
  console.log(`PASS SQL: ${checks.length} assertions`)
  assert.throws(() => run([only('%', all)]), /FAILED: % gives/)
  console.log('PASS control: a wrong SQL expectation fails')
  assert.equal(exists(), before)
  console.log(`PASS rolled back: search_jobs functions in the database before and after = ${before}`)
}

async function main() {
  pureRules()
  await paletteStates()
  sqlFunction()
  assert.throws(() => assert.equal(toSearchResult(row, 'surveyor').href, '/jobs/e1'))
  console.log('PASS control: a wrong expectation fails')
}

main().catch((err) => {
  console.error(err.stderr || err)
  process.exit(1)
})
