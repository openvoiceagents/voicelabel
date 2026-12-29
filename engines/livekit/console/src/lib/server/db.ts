// The console's own data in one SQLite file (Node's built-in node:sqlite, no database
// server). It lives on the console's data volume at $CONSOLE_DATA_DIR/console.db.
import { mkdirSync } from "node:fs";
import path from "node:path";
import type { DatabaseSync } from "node:sqlite";

// Loaded at run time: the bundler does not know this built-in module.
const { DatabaseSync: Database } = process.getBuiltinModule("node:sqlite") as typeof import("node:sqlite");

// Each entry runs once, in order; never edit one that has shipped, add a new one.
const MIGRATIONS = [
  `CREATE TABLE users (
     id INTEGER PRIMARY KEY,
     email TEXT NOT NULL UNIQUE COLLATE NOCASE,
     password_hash TEXT NOT NULL,
     role TEXT NOT NULL,
     created_at TEXT NOT NULL DEFAULT (datetime('now'))
   );
   CREATE TABLE sessions (
     token_hash TEXT PRIMARY KEY,
     user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
     expires_at INTEGER NOT NULL
   );`,
  `CREATE TABLE agents (
     id INTEGER PRIMARY KEY,
     name TEXT NOT NULL,
     instructions TEXT NOT NULL DEFAULT '',
     greeting TEXT NOT NULL DEFAULT '',
     language TEXT NOT NULL DEFAULT 'en',
     llm TEXT NOT NULL,
     stt TEXT NOT NULL,
     tts TEXT NOT NULL,
     voice TEXT NOT NULL DEFAULT '',
     created_at TEXT NOT NULL DEFAULT (datetime('now')),
     updated_at TEXT NOT NULL DEFAULT (datetime('now'))
   );
   CREATE TABLE phone_numbers (
     id INTEGER PRIMARY KEY,
     number TEXT NOT NULL UNIQUE,
     label TEXT NOT NULL DEFAULT '',
     agent_id INTEGER REFERENCES agents(id) ON DELETE SET NULL,
     trunk_id TEXT NOT NULL DEFAULT '',
     rule_id TEXT NOT NULL DEFAULT '',
     created_at TEXT NOT NULL DEFAULT (datetime('now'))
   );
   CREATE TABLE calls (
     id INTEGER PRIMARY KEY,
     room TEXT NOT NULL UNIQUE,
     agent_id INTEGER REFERENCES agents(id) ON DELETE SET NULL,
     direction TEXT NOT NULL DEFAULT 'inbound',
     caller TEXT NOT NULL DEFAULT '',
     callee TEXT NOT NULL DEFAULT '',
     status TEXT NOT NULL DEFAULT 'active',
     started_at TEXT NOT NULL DEFAULT (datetime('now')),
     ended_at TEXT,
     transcript TEXT NOT NULL DEFAULT '[]'
   );
   CREATE INDEX calls_started ON calls(started_at);
   CREATE TABLE api_keys (
     id INTEGER PRIMARY KEY,
     name TEXT NOT NULL,
     prefix TEXT NOT NULL,
     key_hash TEXT NOT NULL UNIQUE,
     user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
     created_at TEXT NOT NULL DEFAULT (datetime('now')),
     last_used_at TEXT
   );
   CREATE TABLE secrets (
     name TEXT PRIMARY KEY,
     value TEXT NOT NULL,
     updated_at TEXT NOT NULL DEFAULT (datetime('now'))
   );`,
];

const store = globalThis as { __RB_CONSOLE_DB__?: DatabaseSync };

export function db(): DatabaseSync {
  if (store.__RB_CONSOLE_DB__) return store.__RB_CONSOLE_DB__;
  const dir = process.env.CONSOLE_DATA_DIR || "/data/console";
  mkdirSync(dir, { recursive: true });
  const d = new Database(path.join(dir, "console.db"));
  d.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;");
  const done = Number((d.prepare("PRAGMA user_version").get() as { user_version: number }).user_version);
  MIGRATIONS.slice(done).forEach((sql, i) => {
    d.exec("BEGIN");
    d.exec(sql);
    d.exec(`PRAGMA user_version = ${done + i + 1}`);
    d.exec("COMMIT");
  });
  return (store.__RB_CONSOLE_DB__ = d);
}
