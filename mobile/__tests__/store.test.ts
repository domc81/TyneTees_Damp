import { migrate, MIGRATIONS, NewerDatabaseError } from '../lib/db'
import { dayKey, formatDay, formatTime, isTomorrow } from '../lib/dates'
import { merge3 } from '../lib/merge'
import { readyApp } from './helpers/app'
import { openNodeDb, tempDbPath } from './helpers/sqlite'

test('upgrading keeps rows; a database from a newer app is refused', async () => {
  const file = tempDbPath()
  const v1 = await openNodeDb(file)
  await v1.run("INSERT INTO kv (key, value) VALUES ('k', 'kept')")
  await v1.close()
  const v2 = await openNodeDb(file, [...MIGRATIONS, "ALTER TABLE kv ADD COLUMN extra TEXT DEFAULT 'new'"])
  expect(await v2.first('SELECT * FROM kv')).toEqual({ key: 'k', value: 'kept', extra: 'new' })
  await expect(migrate(v2)).rejects.toThrow(NewerDatabaseError)
})

test('a failed migration rolls back completely', async () => {
  const db = await openNodeDb()
  await expect(migrate(db, [...MIGRATIONS, 'CREATE TABLE extra (a); NOT SQL;'])).rejects.toThrow()
  expect(await db.first('PRAGMA user_version')).toEqual({ user_version: MIGRATIONS.length })
  expect(await db.first("SELECT 1 AS x FROM sqlite_master WHERE name = 'extra'")).toBeNull()
})

test('parallel saves do not lose one another', async () => {
  const app = await readyApp()
  await Promise.all(
    Array.from({ length: 12 }, (_, i) =>
      app.repo.saveCapture('s1', (c) => ({ ...c, limitations: [...c.limitations, `l${i}`] }))
    )
  )
  expect((await app.repo.getSurvey('s1'))!.capture!.limitations).toHaveLength(12)
  expect(await app.outbox()).toHaveLength(1)
})

test('three-way merge', () => {
  const base = { a: 1, b: 1, tags: ['x'], list: [{ id: '1', n: 1 }, { id: '2', n: 1 }, { id: '3', n: 1 }] }
  const local = { a: 2, b: 1, tags: ['x', 'l'], list: [{ id: '1', n: 2 }, { id: '3', n: 1 }, { id: '4', n: 1 }] }
  const server = { a: 1, b: 3, tags: ['s'], list: [{ id: '3', n: 1 }, { id: '2', n: 9 }, { id: '5', n: 1 }] }
  expect(merge3(base, local, server)).toEqual({
    a: 2,
    b: 3,
    tags: ['x', 'l'],
    // server order then local additions; edit beats delete on both sides
    list: [{ id: '3', n: 1 }, { id: '2', n: 9 }, { id: '5', n: 1 }, { id: '1', n: 2 }, { id: '4', n: 1 }],
  })
  // untouched delete wins; undefined equals absent
  expect(merge3<object>({ a: 1, list: [{ id: '1' }] }, { a: 1, list: [] }, { a: 1, list: [{ id: '1' }] })).toEqual({
    a: 1,
    list: [],
  })
  expect(merge3<object>({ a: 1 }, { a: 1, u: undefined }, { a: 2 })).toEqual({ a: 2 })
  expect(merge3<object>({ a: 1, k: 1 }, { a: 1 }, { a: 1, k: 1 })).toEqual({ a: 1 })
})

test('dates are device-local and formatted by hand', () => {
  expect(formatTime('09:30:00')).toBe('9:30 am')
  expect(formatTime('12:05:00')).toBe('12:05 pm')
  expect(formatTime('00:00:00')).toBe('12:00 am')
  expect(formatDay('2026-12-29')).toBe('Tuesday 29 December')
  expect(dayKey(new Date(2026, 0, 1, 0, 30))).toBe('2026-01-01')
  expect(isTomorrow('2027-01-01', new Date(2026, 11, 31, 23, 59))).toBe(true)
})
