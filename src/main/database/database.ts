import Database from 'better-sqlite3'
import { app } from 'electron'
import { join } from 'node:path'

let database: Database.Database | undefined

const schema = `
PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS connection_groups (
  id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, parent_id INTEGER REFERENCES connection_groups(id) ON DELETE SET NULL,
  sort_order INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS connections (
  id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, host TEXT NOT NULL, port INTEGER NOT NULL DEFAULT 22 CHECK(port BETWEEN 1 AND 65535),
  username TEXT NOT NULL, auth_type TEXT NOT NULL DEFAULT 'password' CHECK(auth_type IN ('password','privateKey')),
  password_secret_key TEXT, private_key_path TEXT, private_key_passphrase_secret_key TEXT,
  group_id INTEGER REFERENCES connection_groups(id) ON DELETE SET NULL, tags TEXT NOT NULL DEFAULT '[]', remark TEXT,
  favorite INTEGER NOT NULL DEFAULT 0, last_connected_at TEXT, connect_timeout INTEGER NOT NULL DEFAULT 10000,
  keepalive_interval INTEGER NOT NULL DEFAULT 30000, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_connections_group ON connections(group_id);
CREATE INDEX IF NOT EXISTS idx_connections_recent ON connections(last_connected_at DESC);
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS command_snippets (
  id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, command TEXT NOT NULL, description TEXT, group_name TEXT,
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS known_hosts (
  id INTEGER PRIMARY KEY AUTOINCREMENT, host TEXT NOT NULL, port INTEGER NOT NULL DEFAULT 22, fingerprint TEXT NOT NULL,
  algorithm TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL, UNIQUE(host, port)
);
CREATE TABLE IF NOT EXISTS port_forwards (
  id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, connection_id INTEGER NOT NULL REFERENCES connections(id) ON DELETE CASCADE,
  local_host TEXT NOT NULL DEFAULT '127.0.0.1', local_port INTEGER NOT NULL CHECK(local_port BETWEEN 1 AND 65535),
  remote_host TEXT NOT NULL, remote_port INTEGER NOT NULL CHECK(remote_port BETWEEN 1 AND 65535), auto_start INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
`

export function getDatabase(): Database.Database {
  if (database) return database
  database = new Database(join(app.getPath('userData'), 'northstar.db'))
  database.pragma('journal_mode = WAL')
  database.pragma('busy_timeout = 5000')
  database.exec(schema)
  return database
}

export function closeDatabase(): void {
  if (!database) return
  database.close()
  database = undefined
}
