import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';

export interface DatabaseConnectionOptions {
  dbPath: string;
  readonly?: boolean;
}

export function createSqliteConnection(options: DatabaseConnectionOptions): Database.Database {
  if (options.dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(options.dbPath), { recursive: true });
  }

  const db = new Database(options.dbPath, {
    readonly: options.readonly ?? false,
  });

  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.pragma('synchronous = NORMAL');
  db.pragma('busy_timeout = 5000');

  return db;
}
