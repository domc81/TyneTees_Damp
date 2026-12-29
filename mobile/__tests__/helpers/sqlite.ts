import fs from 'fs'
import os from 'os'
import path from 'path'
import { createDb, migrate, type Db, type SqlValue } from '../../lib/db'

// Jest's resolver does not know node:sqlite.
const { DatabaseSync } = (process as any).getBuiltinModule('node:sqlite')

export const tempDbPath = () => path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ttdp-db-')), 'app.db')

/** The same serialising wrapper as the device, over a real SQLite file. */
export async function openNodeDb(file = tempDbPath(), migrations?: string[]): Promise<Db> {
  const sqlite = new DatabaseSync(file)
  const db = createDb({
    exec: async (sql) => sqlite.exec(sql),
    run: async (sql, params = []) => ({ changes: Number(sqlite.prepare(sql).run(...params).changes) }),
    all: async <T>(sql: string, params: SqlValue[] = []) =>
      sqlite.prepare(sql).all(...params).map((r: object) => ({ ...r })) as T[],
    first: async <T>(sql: string, params: SqlValue[] = []) => {
      const row = sqlite.prepare(sql).get(...params)
      return row ? ({ ...row } as T) : null
    },
    close: async () => sqlite.close(),
  })
  await db.exec('PRAGMA journal_mode = WAL; PRAGMA secure_delete = ON;')
  await migrate(db, migrations)
  return db
}
