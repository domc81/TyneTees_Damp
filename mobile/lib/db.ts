import * as SQLite from 'expo-sqlite'
import { createMutex } from './util'

export type SqlValue = string | number | null

export interface Tx {
  exec(sql: string): Promise<void>
  run(sql: string, params?: SqlValue[]): Promise<{ changes: number }>
  all<T>(sql: string, params?: SqlValue[]): Promise<T[]>
  first<T>(sql: string, params?: SqlValue[]): Promise<T | null>
}

export interface Db extends Tx {
  /** Inside `fn` use only `tx`: calling the outer Db there would deadlock. */
  transaction<T>(fn: (tx: Tx) => Promise<T>): Promise<T>
  close(): Promise<void>
}

/**
 * Serialises every statement and transaction on one connection, so a stray
 * statement can never land inside someone else's transaction.
 */
export function createDb(raw: Tx & { close(): Promise<void> }): Db {
  const lock = createMutex()
  return {
    exec: (sql) => lock(() => raw.exec(sql)),
    run: (sql, params) => lock(() => raw.run(sql, params)),
    all: <T>(sql: string, params?: SqlValue[]) => lock(() => raw.all<T>(sql, params)),
    first: <T>(sql: string, params?: SqlValue[]) => lock(() => raw.first<T>(sql, params)),
    close: () => lock(() => raw.close()),
    transaction: <T>(fn: (tx: Tx) => Promise<T>) =>
      lock(async () => {
        await raw.exec('BEGIN IMMEDIATE')
        try {
          const result = await fn(raw)
          await raw.exec('COMMIT')
          return result
        } catch (err) {
          await raw.exec('ROLLBACK').catch(() => {})
          throw err
        }
      }),
  }
}

// Append only. Never edit a released migration.
export const MIGRATIONS: string[] = [
  `CREATE TABLE surveys (
     id TEXT PRIMARY KEY,
     job TEXT NOT NULL,
     booking_date TEXT,
     start_time TEXT,
     capture TEXT,
     base_capture TEXT,
     version TEXT,
     photos TEXT,
     downloaded_at INTEGER,
     downloaded_job_updated_at TEXT
   );
   CREATE TABLE outbox (
     seq INTEGER PRIMARY KEY AUTOINCREMENT,
     survey_id TEXT NOT NULL,
     kind TEXT NOT NULL,
     key TEXT NOT NULL UNIQUE,
     payload TEXT NOT NULL,
     attempts INTEGER NOT NULL DEFAULT 0,
     next_attempt_at INTEGER NOT NULL DEFAULT 0,
     blocked_reason TEXT,
     created_at INTEGER NOT NULL
   );
   CREATE INDEX outbox_survey ON outbox (survey_id, seq);
   CREATE TABLE photos (
     id TEXT PRIMARY KEY,
     survey_id TEXT NOT NULL,
     step TEXT NOT NULL,
     category TEXT NOT NULL,
     room_id TEXT,
     local_uri TEXT NOT NULL,
     meta TEXT,
     status TEXT NOT NULL DEFAULT 'pending'
   );
   CREATE TABLE kv (key TEXT PRIMARY KEY, value TEXT NOT NULL);`,
  // photos.local_uri holds a file name ('' when the photo is only on the server).
  // outbox.subject is the photo or voice note id; NULL for captures.
  `ALTER TABLE outbox ADD COLUMN subject TEXT;
   ALTER TABLE photos ADD COLUMN description TEXT NOT NULL DEFAULT '';
   ALTER TABLE photos ADD COLUMN visibility TEXT NOT NULL DEFAULT 'customer';
   ALTER TABLE photos ADD COLUMN original_name TEXT;
   ALTER TABLE photos ADD COLUMN storage_path TEXT;
   ALTER TABLE photos ADD COLUMN width INTEGER NOT NULL DEFAULT 0;
   ALTER TABLE photos ADD COLUMN height INTEGER NOT NULL DEFAULT 0;
   ALTER TABLE photos ADD COLUMN taken_at TEXT;
   ALTER TABLE photos ADD COLUMN strokes TEXT;
   ALTER TABLE photos ADD COLUMN sent INTEGER NOT NULL DEFAULT 0;
   ALTER TABLE photos ADD COLUMN meta_dirty INTEGER NOT NULL DEFAULT 0;
   ALTER TABLE photos ADD COLUMN error TEXT;
   ALTER TABLE photos ADD COLUMN deleted_at INTEGER;
   ALTER TABLE photos ADD COLUMN uploaded_at INTEGER;
   CREATE TABLE voice (
     id TEXT PRIMARY KEY,
     survey_id TEXT NOT NULL,
     target TEXT NOT NULL,
     label TEXT,
     file TEXT NOT NULL,
     seconds INTEGER NOT NULL,
     status TEXT NOT NULL DEFAULT 'waiting',
     error TEXT
   );`,
  // The server's reasons for refusing the last submit, until the next edit.
  `ALTER TABLE surveys ADD COLUMN submit_checks TEXT;`,
  // Spoken notes that fill the form. Proposals stay here until accepted; room_id NULL = whole property.
  `ALTER TABLE voice ADD COLUMN transcript TEXT;
   CREATE TABLE proposals (
     id TEXT PRIMARY KEY,
     survey_id TEXT NOT NULL,
     room_id TEXT,
     position INTEGER NOT NULL,
     body TEXT NOT NULL,
     created_at INTEGER NOT NULL
   );`,
]

export class NewerDatabaseError extends Error {
  constructor() {
    super('The data on this device was saved by a newer version of the app. Update the app to open it.')
    this.name = 'NewerDatabaseError'
  }
}

export async function migrate(db: Db, migrations: string[] = MIGRATIONS): Promise<void> {
  const current = (await db.first<{ user_version: number }>('PRAGMA user_version'))!.user_version
  if (current > migrations.length) throw new NewerDatabaseError()
  for (let v = current; v < migrations.length; v++) {
    await db.transaction(async (tx) => {
      await tx.exec(migrations[v])
      await tx.exec(`PRAGMA user_version = ${v + 1}`)
    })
  }
}

export async function openExpoDb(name = 'ttdp.db'): Promise<Db> {
  const sqlite = await SQLite.openDatabaseAsync(name)
  const db = createDb({
    exec: (sql) => sqlite.execAsync(sql),
    run: (sql, params = []) => sqlite.runAsync(sql, params),
    all: <T>(sql: string, params: SqlValue[] = []) => sqlite.getAllAsync<T>(sql, params),
    first: <T>(sql: string, params: SqlValue[] = []) => sqlite.getFirstAsync<T>(sql, params),
    close: () => sqlite.closeAsync(),
  })
  // secure_delete: deleted customer data is overwritten, not left in free pages.
  await db.exec('PRAGMA journal_mode = WAL; PRAGMA secure_delete = ON;')
  await migrate(db)
  return db
}

export const kvGet = async (tx: Tx, key: string) =>
  (await tx.first<{ value: string }>('SELECT value FROM kv WHERE key = ?', [key]))?.value ?? null

export const kvSet = async (tx: Tx, key: string, value: string | null) => {
  if (value === null) await tx.run('DELETE FROM kv WHERE key = ?', [key])
  else await tx.run('INSERT OR REPLACE INTO kv (key, value) VALUES (?, ?)', [key, value])
}
