// API keys for programs that call the console's API. A key acts as the member who made
// it, with that member's current role; the database keeps only its hash.
import { createHash, randomBytes } from "node:crypto";

import { db } from "./db";
import { getUser, type User } from "./users";

export const KEY_PREFIX = "rbk_";
export type ApiKey = { id: number; name: string; prefix: string; user_id: number; email: string; created_at: string; last_used_at: string | null };

const hash = (k: string) => createHash("sha256").update(k).digest("hex");

export const listApiKeys = () =>
  db().prepare("SELECT k.id, k.name, k.prefix, k.user_id, u.email, k.created_at, k.last_used_at FROM api_keys k JOIN users u ON u.id = k.user_id ORDER BY k.id DESC").all() as ApiKey[];

/** The new key, shown once. */
export function createApiKey(name: string, userId: number): { id: number; key: string } {
  const key = KEY_PREFIX + randomBytes(24).toString("base64url");
  const r = db().prepare("INSERT INTO api_keys (name, prefix, key_hash, user_id) VALUES (?, ?, ?, ?)").run(name, key.slice(0, KEY_PREFIX.length + 6), hash(key), userId);
  return { id: Number(r.lastInsertRowid), key };
}

export const deleteApiKey = (id: number) => db().prepare("DELETE FROM api_keys WHERE id = ?").run(id).changes > 0;

export function userForApiKey(key: string): User | null {
  if (!key.startsWith(KEY_PREFIX)) return null;
  const row = db().prepare("SELECT id, user_id FROM api_keys WHERE key_hash = ?").get(hash(key)) as { id: number; user_id: number } | undefined;
  if (!row) return null;
  db().prepare("UPDATE api_keys SET last_used_at = datetime('now') WHERE id = ?").run(row.id);
  return getUser(row.user_id);
}
