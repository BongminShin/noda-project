import * as SQLite from 'expo-sqlite';

let _db: SQLite.SQLiteDatabase | null = null;

export function getDb(): SQLite.SQLiteDatabase {
  if (!_db) {
    _db = SQLite.openDatabaseSync('noda.db');
  }
  return _db;
}

/** Run once on app launch to create local tables. */
export function initLocalDb() {
  const db = getDb();

  db.execSync(`
    CREATE TABLE IF NOT EXISTS roles (
      id TEXT PRIMARY KEY,
      data TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      synced INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS workflows (
      id TEXT PRIMARY KEY,
      data TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      synced INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS sync_queue (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      table_name TEXT NOT NULL,
      operation TEXT NOT NULL,
      data TEXT NOT NULL,
      local_timestamp TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS kv (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);
}

// ─── Generic helpers ───

export function upsertRow(table: string, id: string, data: object) {
  const db = getDb();
  const json = JSON.stringify(data);
  const now = new Date().toISOString();
  db.runSync(
    `INSERT OR REPLACE INTO ${table} (id, data, updated_at, synced) VALUES (?, ?, ?, 0)`,
    [id, json, now]
  );
  // Queue for sync
  db.runSync(
    `INSERT INTO sync_queue (table_name, operation, data, local_timestamp) VALUES (?, 'upsert', ?, ?)`,
    [table, json, now]
  );
}

export function deleteRow(table: string, id: string) {
  const db = getDb();
  const now = new Date().toISOString();
  db.runSync(`DELETE FROM ${table} WHERE id = ?`, [id]);
  db.runSync(
    `INSERT INTO sync_queue (table_name, operation, data, local_timestamp) VALUES (?, 'delete', ?, ?)`,
    [table, JSON.stringify({ id }), now]
  );
}

export function getAllRows<T>(table: string): T[] {
  const db = getDb();
  const rows = db.getAllSync(`SELECT data FROM ${table}`) as { data: string }[];
  return rows.map((r) => JSON.parse(r.data) as T);
}

export function getRow<T>(table: string, id: string): T | null {
  const db = getDb();
  const row = db.getFirstSync(`SELECT data FROM ${table} WHERE id = ?`, [id]) as { data: string } | null;
  return row ? (JSON.parse(row.data) as T) : null;
}

export function getPendingSyncItems() {
  const db = getDb();
  return db.getAllSync(`SELECT * FROM sync_queue ORDER BY id ASC`) as Array<{
    id: number;
    table_name: string;
    operation: string;
    data: string;
    local_timestamp: string;
  }>;
}

export function clearSyncQueue(upToId: number) {
  const db = getDb();
  db.runSync(`DELETE FROM sync_queue WHERE id <= ?`, [upToId]);
}

export function kvGet(key: string): string | null {
  const db = getDb();
  const row = db.getFirstSync(`SELECT value FROM kv WHERE key = ?`, [key]) as { value: string } | null;
  return row?.value ?? null;
}

export function kvSet(key: string, value: string) {
  const db = getDb();
  db.runSync(`INSERT OR REPLACE INTO kv (key, value) VALUES (?, ?)`, [key, value]);
}
